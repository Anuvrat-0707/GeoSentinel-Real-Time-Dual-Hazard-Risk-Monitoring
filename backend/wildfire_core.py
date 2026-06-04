from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
import time
import threading

import geopandas as gpd
import numpy as np
import pandas as pd
import pyproj
import rasterio
from rasterio.windows import Window
from concurrent.futures import ThreadPoolExecutor, as_completed

from backend.core import (
    fetch_json,
    _ttl_get,
    _ttl_set,
    EARTH_SEARCH_URL,
    OPEN_METEO_URL,
    SATELLITE_TTL,
    load_adm1_regions,
)

# ── TTL caches ────────────────────────────────────────────────────────────────
_WF_LST_CACHE:  dict[str, tuple[Any, float]] = {}
_WF_NDVI_CACHE: dict[str, tuple[Any, float]] = {}
_WF_EST_CACHE:  dict[str, tuple[Any, float]] = {}   # estimated NDVI cache
WF_LST_TTL  = 30 * 60
WF_NDVI_TTL = SATELLITE_TTL   # 6 hours
WF_EST_TTL  = 60 * 60         # 1 hour for estimates

NDVI_HIGH    = 0.35
NDVI_MED     = 0.55
LST_HIGH     = 38.0
LST_MED      = 30.0
NDVI_FALLBACK = 0.45


# ─────────────────────────────────────────────────────────────────────────────
# LST + estimated NDVI  (Open-Meteo — fast, always available, single call)
# ─────────────────────────────────────────────────────────────────────────────
def fetch_lst_and_ndvi_estimate(lat: float, lon: float) -> dict[str, Any]:
    """
    Single Open-Meteo call that returns:
      - lst_mean, lst_max, lst_source
      - ndvi_est: estimated NDVI from soil moisture + ET0 (fast proxy, ±0.1 accuracy)
      - ndvi_est_source: label so UI can show it's an estimate
    """
    key = f"lst_est:{round(lat, 3)}:{round(lon, 3)}"
    cached = _ttl_get(_WF_LST_CACHE, key)
    if cached is not None:
        return cached

    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "hourly": "temperature_2m,soil_temperature_0cm,soil_moisture_0_to_1cm,et0_fao_evapotranspiration",
        "daily": "et0_fao_evapotranspiration",
        "past_days": 3,
        "forecast_days": 1,
        "timezone": "UTC",
    }
    raw = fetch_json(OPEN_METEO_URL, params=params, timeout=10)

    fallback = {
        "lst_mean": 25.0, "lst_max": 25.0, "lst_source": "Unavailable",
        "ndvi_est": None, "ndvi_est_source": "Unavailable",
    }
    if not raw or "hourly" not in raw:
        _ttl_set(_WF_LST_CACHE, key, fallback, WF_LST_TTL)
        return fallback

    h = raw["hourly"]
    temps  = [float(v) for v in h.get("temperature_2m", []) if v is not None]
    soil_t = [float(v) for v in h.get("soil_temperature_0cm", []) if v is not None]
    soil_m = [float(v) for v in h.get("soil_moisture_0_to_1cm", []) if v is not None]
    et0_h  = [float(v) for v in h.get("et0_fao_evapotranspiration", []) if v is not None]

    # For arid/desert regions soil_temperature_0cm is often null — always prefer air temp if soil is missing
    lst_vals = soil_t[-24:] if len(soil_t) >= 6 else temps[-24:]
    if not lst_vals:
        _ttl_set(_WF_LST_CACHE, key, fallback, WF_LST_TTL)
        return fallback

    lst_series = pd.Series(lst_vals)
    lst_mean = float(lst_series.mean())
    lst_max  = float(lst_series.max())

    # Estimate NDVI from soil moisture and evapotranspiration
    # Dry soil + high ET0 = low NDVI (fire risk); wet soil + low ET0 = high NDVI
    ndvi_est = None
    if soil_m and et0_h:
        sm_mean  = float(np.mean(soil_m[-24:]))
        et0_mean = float(np.mean(et0_h[-24:]))
        sm_norm  = float(np.clip((sm_mean - 0.02) / 0.33, 0, 1))   # 0.02=very dry desert, 0.35=wet
        stress   = float(np.clip(et0_mean / 0.5, 0, 1)) * (1 - sm_norm)
        ndvi_est = float(np.clip(0.75 - stress * 0.65, 0.05, 0.75))
    elif soil_m:
        sm_mean  = float(np.mean(soil_m[-24:]))
        ndvi_est = float(np.clip(0.10 + sm_mean * 1.5, 0.05, 0.75))
    elif temps:
        # Last resort: hot + no moisture data = assume dry vegetation
        t_mean = float(np.mean(temps[-24:]))
        ndvi_est = float(np.clip(0.55 - (t_mean - 15) * 0.008, 0.10, 0.65))

    result = {
        "lst_mean": lst_mean,
        "lst_max": lst_max,
        "lst_source": "Open-Meteo",
        "ndvi_est": ndvi_est,
        "ndvi_est_source": "Estimated (soil/ET0)" if ndvi_est is not None else None,
    }
    _ttl_set(_WF_LST_CACHE, key, result, WF_LST_TTL)
    return result


# Keep old fetch_lst for country-level scan compatibility
def fetch_lst(lat: float, lon: float) -> dict[str, float]:
    r = fetch_lst_and_ndvi_estimate(lat, lon)
    return {"lst_mean": r["lst_mean"], "lst_max": r["lst_max"], "lst_source": r["lst_source"]}


# ─────────────────────────────────────────────────────────────────────────────
# Sentinel-2 NDVI  (slow, background only)
# ─────────────────────────────────────────────────────────────────────────────
def _sample_band(href: str, lon: float, lat: float) -> float | None:
    try:
        with rasterio.Env(AWS_NO_SIGN_REQUEST="YES"):
            with rasterio.open(href) as ds:
                transformer = pyproj.Transformer.from_crs("EPSG:4326", ds.crs, always_xy=True)
                x, y = transformer.transform(lon, lat)
                row, col = ds.index(x, y)
                row = max(0, min(row, ds.height - 1))
                col = max(0, min(col, ds.width - 1))
                window = Window(max(0, col - 1), max(0, row - 1), 3, 3)
                block = ds.read(1, window=window, boundless=True, masked=True).astype("float32")
                valid = block.compressed() if np.ma.is_masked(block) else block.ravel()
                return float(valid.mean()) if valid.size > 0 else None
    except Exception:
        return None


def fetch_sentinel_ndvi(
    lat: float, lon: float,
    minx: float, miny: float, maxx: float, maxy: float,
    cache_key: str,
    timeout: int = 25,
) -> float | None:
    cached = _ttl_get(_WF_NDVI_CACHE, cache_key)
    if cached is not None:
        return None if cached == -999 else cached

    pad = 0.1
    now = datetime.now(timezone.utc)
    payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": [minx - pad, miny - pad, maxx + pad, maxy + pad],
        "datetime": f"{(now - timedelta(days=15)).isoformat()}/{now.isoformat()}",
        "limit": 1,
        "query": {"eo:cloud_cover": {"lt": 60}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
    }
    raw = fetch_json(EARTH_SEARCH_URL, payload=payload, timeout=10)
    if not raw or not raw.get("features"):
        _ttl_set(_WF_NDVI_CACHE, cache_key, -999, WF_NDVI_TTL)
        return None

    assets = raw["features"][0].get("assets", {})
    red_href = assets.get("red", {}).get("href")
    nir_href = assets.get("nir", {}).get("href")
    if not red_href or not nir_href:
        _ttl_set(_WF_NDVI_CACHE, cache_key, -999, WF_NDVI_TTL)
        return None

    ndvi = None
    try:
        with ThreadPoolExecutor(max_workers=2) as ex:
            b4 = ex.submit(_sample_band, red_href, lon, lat).result(timeout=timeout)
            b8 = ex.submit(_sample_band, nir_href, lon, lat).result(timeout=timeout)
            if b4 is not None and b8 is not None and (b8 + b4) != 0:
                ndvi = float(np.clip((b8 - b4) / (b8 + b4), -1, 1))
    except Exception:
        pass

    _ttl_set(_WF_NDVI_CACHE, cache_key, ndvi if ndvi is not None else -999, WF_NDVI_TTL)
    return ndvi


# ─────────────────────────────────────────────────────────────────────────────
# Risk logic
# ─────────────────────────────────────────────────────────────────────────────
def wildfire_risk_band(ndvi: float, lst: float) -> str:
    if ndvi < NDVI_HIGH and lst > LST_HIGH:
        return "High"
    if ndvi < NDVI_MED and lst > LST_MED:
        return "Medium"
    return "Low"


def compute_wildfire_score(ndvi: float, lst: float) -> float:
    dryness = float(np.clip(1.0 - ndvi, 0, 1))
    heat    = float(np.clip((lst - 10.0) / 50.0, 0, 1))
    return float(np.clip(dryness * 0.60 + heat * 0.40, 0, 1))


def _make_obs(
    name: str, iso3: str, lat: float, lon: float,
    lst_data: dict, ndvi: float | None,
    cloud: float = 50.0, scene_time: str | None = None,
    sat_status: str = "LST Only",
    continent: str = "",
    ndvi_source: str = "Sentinel-2",
) -> dict[str, Any]:
    ndvi_for_score = ndvi if ndvi is not None else NDVI_FALLBACK
    return {
        "name": name,
        "iso3": iso3,
        "continent": continent,
        "latitude": lat,
        "longitude": lon,
        "ndvi": float(ndvi) if ndvi is not None else None,
        "ndviSource": ndvi_source if ndvi is not None else None,
        "lstMean": float(lst_data["lst_mean"]),
        "lstMax":  float(lst_data["lst_max"]),
        "lstSource": lst_data["lst_source"],
        "cloudCover": float(cloud),
        "sceneTime": scene_time,
        "satelliteStatus": sat_status,
        "riskBand": wildfire_risk_band(ndvi_for_score, lst_data["lst_mean"]),
        "riskScore": compute_wildfire_score(ndvi_for_score, lst_data["lst_mean"]),
        "dataReliability": "High" if sat_status == "Live Sentinel-2" else "Moderate",
    }


# ─────────────────────────────────────────────────────────────────────────────
# Country scan — Phase 1: LST only (fast)
# ─────────────────────────────────────────────────────────────────────────────
def build_wildfire_lst_only(countries_gdf: gpd.GeoDataFrame) -> pd.DataFrame:
    def fetch_row(row):
        try:
            pt = row.geometry.representative_point()
            lat, lon = float(pt.y), float(pt.x)
            lst_data = fetch_lst(lat, lon)
            return _make_obs(row.country, row.iso3, lat, lon, lst_data, None,
                             continent=getattr(row, "continent", ""))
        except Exception:
            return None

    with ThreadPoolExecutor(max_workers=25) as ex:
        rows = list(ex.map(fetch_row, countries_gdf.itertuples(index=False)))

    df = pd.DataFrame([r for r in rows if r])
    return df.sort_values("riskScore", ascending=False).reset_index(drop=True) if not df.empty else df


# ─────────────────────────────────────────────────────────────────────────────
# Country scan — Phase 2: NDVI enrichment (background)
# ─────────────────────────────────────────────────────────────────────────────
def enrich_with_ndvi(countries_gdf: gpd.GeoDataFrame, continent: str, data_cache: dict) -> None:
    existing: pd.DataFrame | None = data_cache.get("wf_country_scores")
    if existing is None or existing.empty:
        return

    rows_by_iso = {row["iso3"]: dict(row) for _, row in existing.iterrows()}
    geo_bounds = {}
    for row in countries_gdf.itertuples(index=False):
        try:
            geo_bounds[row.iso3] = row.geometry.bounds
        except Exception:
            pass

    def fetch_ndvi_row(item):
        iso3, d = item
        lat, lon = d["latitude"], d["longitude"]
        bounds = geo_bounds.get(iso3, (lon - 1, lat - 1, lon + 1, lat + 1))
        ndvi = fetch_sentinel_ndvi(lat, lon, *bounds,
                                   cache_key=f"wf:{round(lat,3)}:{round(lon,3)}", timeout=20)
        return iso3, ndvi

    with ThreadPoolExecutor(max_workers=15) as ex:
        futures = {ex.submit(fetch_ndvi_row, item): item[0] for item in rows_by_iso.items()}
        deadline = time.time() + 110
        for future in as_completed(futures, timeout=None):
            try:
                iso3, ndvi = future.result(timeout=2)
                if ndvi is not None:
                    d = rows_by_iso[iso3]
                    lst_data = {"lst_mean": d["lstMean"], "lst_max": d["lstMax"], "lst_source": d["lstSource"]}
                    rows_by_iso[iso3] = _make_obs(
                        d["name"], iso3, d["latitude"], d["longitude"], lst_data, ndvi,
                        sat_status="Live Sentinel-2", continent=d.get("continent", continent),
                    )
            except Exception:
                pass
            if time.time() > deadline:
                for f in futures: f.cancel()
                break

    df = pd.DataFrame(list(rows_by_iso.values()))
    if not df.empty:
        df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
        data_cache["wf_country_scores"] = df
        data_cache["wf_current_continent_cached"] = continent
        print(f"[Wildfire] NDVI enrichment: {int(df['ndvi'].notna().sum())}/{len(df)} countries")


def build_wildfire_country_dataset(countries_gdf: gpd.GeoDataFrame) -> pd.DataFrame:
    return build_wildfire_lst_only(countries_gdf)


# ─────────────────────────────────────────────────────────────────────────────
# Region scan — FAST: real ADM1 + LST + estimated NDVI (all from Open-Meteo)
# ─────────────────────────────────────────────────────────────────────────────
def build_wildfire_regions(country_name: str, iso3: str, max_regions: int) -> pd.DataFrame:
    """
    Returns real ADM1 regions with LST + estimated NDVI immediately (~10-20s).
    Sentinel-2 NDVI enrichment runs in background via enrich_regions_with_ndvi().
    """
    try:
        adm1 = load_adm1_regions(iso3).head(max_regions)
    except Exception as e:
        print(f"[Wildfire] load_adm1_regions failed for {iso3}: {e}")
        return pd.DataFrame()

    if adm1.empty:
        print(f"[Wildfire] No ADM1 regions found for {iso3}")
        return pd.DataFrame()

    def process_region(row) -> dict | None:
        try:
            pt = row.geometry.representative_point()
            lat, lon = float(pt.y), float(pt.x)
            data = fetch_lst_and_ndvi_estimate(lat, lon)
            lst_data = {"lst_mean": data["lst_mean"], "lst_max": data["lst_max"], "lst_source": data["lst_source"]}
            ndvi_est = data.get("ndvi_est")
            ndvi_src = data.get("ndvi_est_source") or "Estimated"
            obs = _make_obs(
                row.region, iso3, lat, lon, lst_data, ndvi_est,
                sat_status="Estimated" if ndvi_est is not None else "LST Only",
                ndvi_source=ndvi_src,
            )
            obs["country"] = country_name
            return obs
        except Exception as e:
            print(f"[Wildfire] Region error {getattr(row, 'region', '?')}: {e}")
            return None

    with ThreadPoolExecutor(max_workers=15) as ex:
        rows = list(ex.map(process_region, adm1.itertuples(index=False)))

    df = pd.DataFrame([r for r in rows if r])
    if df.empty:
        return df
    df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
    print(f"[Wildfire] Regions built for {iso3}: {len(df)} regions, "
          f"{int(df['ndvi'].notna().sum())} with estimated NDVI")
    return df


# ─────────────────────────────────────────────────────────────────────────────
# Region NDVI background enrichment — upgrades estimates to Sentinel-2 values
# ─────────────────────────────────────────────────────────────────────────────
def enrich_regions_with_ndvi(
    country_name: str, iso3: str, max_regions: int,
    data_cache: dict, cache_key: str,
) -> None:
    existing: pd.DataFrame | None = data_cache.get(cache_key)
    if existing is None or existing.empty:
        return

    try:
        adm1 = load_adm1_regions(iso3).head(max_regions)
    except Exception:
        return

    adm1_by_name = {row.region: row for row in adm1.itertuples(index=False)}
    rows_by_name = {row["name"]: dict(row) for _, row in existing.iterrows()}

    def fetch_sentinel(item):
        name, d = item
        adm1_row = adm1_by_name.get(name)
        lat, lon = d["latitude"], d["longitude"]
        bounds = adm1_row.geometry.bounds if adm1_row is not None else (lon-1, lat-1, lon+1, lat+1)
        ndvi = fetch_sentinel_ndvi(lat, lon, *bounds,
                                   cache_key=f"wf_reg:{round(lat,3)}:{round(lon,3)}", timeout=25)
        return name, ndvi

    with ThreadPoolExecutor(max_workers=8) as ex:
        futures = {ex.submit(fetch_sentinel, item): item[0] for item in rows_by_name.items()}
        deadline = time.time() + 90
        for future in as_completed(futures, timeout=None):
            try:
                name, ndvi = future.result(timeout=2)
                if ndvi is not None:
                    d = rows_by_name[name]
                    lst_data = {"lst_mean": d["lstMean"], "lst_max": d["lstMax"], "lst_source": d["lstSource"]}
                    obs = _make_obs(name, iso3, d["latitude"], d["longitude"], lst_data, ndvi,
                                   sat_status="Live Sentinel-2", ndvi_source="Sentinel-2")
                    obs["country"] = country_name
                    rows_by_name[name] = obs
            except Exception:
                pass
            if time.time() > deadline:
                for f in futures: f.cancel()
                break

    df = pd.DataFrame(list(rows_by_name.values()))
    if not df.empty:
        df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
        data_cache[cache_key] = df
        sentinel_count = int((df["satelliteStatus"] == "Live Sentinel-2").sum())
        print(f"[Wildfire] Sentinel-2 enrichment done for {iso3}: {sentinel_count}/{len(df)} upgraded")
