from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
import os
import sys
import time

import folium
import geopandas as gpd
import numpy as np
import pandas as pd
import pyproj
import rasterio
import requests
from rasterio.windows import Window
from shapely.geometry import shape
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


# Use absolute paths to ensure reliability across different execution contexts
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TRAINING_DATA_PATH = os.path.join(BASE_DIR, "flood_training_samples.csv")
NOTEBOOKS_DIR = os.path.join(BASE_DIR, "notebooks")
WORLD_GEOJSON_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
    "ne_110m_admin_0_countries.geojson"
)
GEOBOUNDARIES_URL = "https://www.geoboundaries.org/api/current/gbOpen/{iso3}/ADM1/"
EARTH_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search"
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
NASA_POWER_URL = "https://power.larc.nasa.gov/api/temporal/hourly/point"
SUPPORTED_CONTINENTS = [
    "Africa",
    "Asia",
    "Europe",
    "North America",
    "South America",
    "Oceania",
]
MODEL_FEATURES = [
    "B3",
    "B8",
    "NDWI",
    "b3_b8_ratio",
    "b3_minus_b8",
    "ndwi_abs",
    "ndwi_sq",
]

# TTL cache: {key: (value, expiry_timestamp)}
_RAINFALL_CACHE: dict[str, tuple[Any, float]] = {}
_SATELLITE_CACHE: dict[str, tuple[Any, float]] = {}
RAINFALL_TTL = 30 * 60       # 30 minutes — near real-time rainfall
SATELLITE_TTL = 6 * 60 * 60  # 6 hours — Sentinel-2 scenes don't change that fast


def _ttl_get(cache: dict, key: str) -> Any | None:
    entry = cache.get(key)
    if entry and time.time() < entry[1]:
        return entry[0]
    return None


def _ttl_set(cache: dict, key: str, value: Any, ttl: float) -> None:
    cache[key] = (value, time.time() + ttl)


# Global session for connection reuse
GLOBAL_SESSION = requests.Session()
adapter = HTTPAdapter(pool_connections=25, pool_maxsize=25)
GLOBAL_SESSION.mount("http://", adapter)
GLOBAL_SESSION.mount("https://", adapter)
GLOBAL_SESSION.headers.update({"User-Agent": "FloodSight-Atlas-Backend/3.0"})


def fetch_json(url: str, *, params: dict[str, Any] | None = None, payload: dict[str, Any] | None = None, timeout: int = 15) -> Any:
    try:
        if payload is None:
            response = GLOBAL_SESSION.get(url, params=params, timeout=timeout)
        else:
            response = GLOBAL_SESSION.post(url, params=params, json=payload, timeout=timeout)
        response.raise_for_status()
        return response.json()
    except Exception:
        return None


def fetch_text(url: str, timeout: int = 15) -> str | None:
    try:
        response = GLOBAL_SESSION.get(url, timeout=timeout)
        response.raise_for_status()
        return response.text
    except Exception:
        return None


def engineer_model_features(frame: pd.DataFrame) -> pd.DataFrame:
    engineered = frame.copy()
    b8_safe = engineered["B8"].replace(0, np.nan)
    engineered["b3_b8_ratio"] = engineered["B3"] / b8_safe
    engineered["b3_b8_ratio"] = engineered["b3_b8_ratio"].replace([np.inf, -np.inf], np.nan).fillna(0.0)
    engineered["b3_minus_b8"] = engineered["B3"] - engineered["B8"]
    engineered["ndwi_abs"] = engineered["NDWI"].abs()
    engineered["ndwi_sq"] = engineered["NDWI"] ** 2
    return engineered


def load_training_data() -> pd.DataFrame:
    """Load and merge all available training CSVs into one global dataset."""
    frames: list[pd.DataFrame] = []

    # Root training CSV (uses 'Flood' capitalised)
    if os.path.exists(TRAINING_DATA_PATH):
        df = pd.read_csv(TRAINING_DATA_PATH)
        df.columns = df.columns.str.strip()
        if "Flood" in df.columns:
            df = df.rename(columns={"Flood": "flood"})
        frames.append(df)

    # Regional CSVs in notebooks/ (use 'flood' lowercase)
    regional_pattern = "flood_training_"
    if os.path.isdir(NOTEBOOKS_DIR):
        for fname in os.listdir(NOTEBOOKS_DIR):
            if fname.startswith(regional_pattern) and fname.endswith(".csv"):
                fpath = os.path.join(NOTEBOOKS_DIR, fname)
                try:
                    df = pd.read_csv(fpath)
                    df.columns = df.columns.str.strip()
                    # Normalise flood column name
                    if "Flood" in df.columns:
                        df = df.rename(columns={"Flood": "flood"})
                    if "flood" in df.columns and "B3" in df.columns and "B8" in df.columns:
                        frames.append(df)
                except Exception:
                    pass

    if not frames:
        raise RuntimeError(f"No training data found at {TRAINING_DATA_PATH}")

    combined = pd.concat(frames, ignore_index=True)
    # Normalise final flood column to 'Flood' for downstream compatibility
    if "flood" in combined.columns:
        combined = combined.rename(columns={"flood": "Flood"})
    combined.columns = combined.columns.str.strip()
    print(f"[FloodSight] Training data loaded: {len(combined)} samples from {len(frames)} file(s)")
    return combined


def train_flood_model() -> dict[str, Any]:
    training = engineer_model_features(load_training_data())
    X = training[MODEL_FEATURES]
    y = training["Flood"]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y,
    )

    model = RandomForestClassifier(
        n_estimators=300,
        max_depth=14,
        min_samples_leaf=4,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)

    test_predictions = model.predict(X_test)
    report = classification_report(y_test, test_predictions, output_dict=True)

    return {
        "model": model,
        "accuracy": accuracy_score(y_test, test_predictions),
        "precision": report["1"]["precision"],
        "recall": report["1"]["recall"],
        "medians": X.median().to_dict(),
    }


def load_world_boundaries() -> gpd.GeoDataFrame:
    import json
    import os
    local_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "world_boundaries.geojson")
    
    if os.path.exists(local_path):
        with open(local_path, "r", encoding="utf-8") as f:
            raw = json.load(f)
    else:
        raw = fetch_json(WORLD_GEOJSON_URL)
        if not raw or "features" not in raw:
            raise RuntimeError("Unable to load Natural Earth country boundaries.")
        try:
            with open(local_path, "w", encoding="utf-8") as f:
                json.dump(raw, f)
        except Exception:
            pass

    rows: list[dict[str, Any]] = []
    for feature in raw["features"]:
        properties = feature["properties"]
        continent = properties.get("CONTINENT")
        if continent not in SUPPORTED_CONTINENTS:
            continue
        iso3 = properties.get("ISO_A3")
        if not iso3 or iso3 == "-99":
            continue
        geometry = shape(feature["geometry"])
        if geometry.is_empty:
            continue
        rows.append(
            {
                "country": properties.get("ADMIN"),
                "iso3": iso3,
                "continent": continent,
                "geometry": geometry,
            }
        )

    world = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    world["label_point"] = world.geometry.representative_point()
    return world.sort_values(["continent", "country"]).reset_index(drop=True)


def get_point_lat_lon(point) -> tuple[float, float]:
    return float(point.y), float(point.x)


def fetch_openmeteo_rainfall(lat: float, lon: float) -> dict[str, float]:
    key = f"om:{round(lat, 3)}:{round(lon, 3)}"
    cached = _ttl_get(_RAINFALL_CACHE, key)
    if cached is not None:
        return cached

    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "hourly": "precipitation",
        "past_days": 2,
        "forecast_days": 1,
        "timezone": "UTC",
    }
    raw = fetch_json(OPEN_METEO_URL, params=params)
    if not raw or "hourly" not in raw:
        result = {"rain_24h": 0.0, "rain_72h": 0.0, "rain_max_hourly": 0.0, "rain_source": "Open-Meteo unavailable"}
        _ttl_set(_RAINFALL_CACHE, key, result, RAINFALL_TTL)
        return result

    values = [float(v or 0.0) for v in raw["hourly"].get("precipitation", [])]
    if not values:
        result = {"rain_24h": 0.0, "rain_72h": 0.0, "rain_max_hourly": 0.0, "rain_source": "Open-Meteo empty"}
        _ttl_set(_RAINFALL_CACHE, key, result, RAINFALL_TTL)
        return result

    series = pd.Series(values[-72:])
    result = {
        "rain_24h": float(series.tail(24).sum()),
        "rain_72h": float(series.sum()),
        "rain_max_hourly": float(series.max()),
        "rain_source": "Open-Meteo",
    }
    _ttl_set(_RAINFALL_CACHE, key, result, RAINFALL_TTL)
    return result


def fetch_nasa_power_rainfall(lat: float, lon: float) -> dict[str, float]:
    key = f"nasa:{round(lat, 3)}:{round(lon, 3)}"
    cached = _ttl_get(_RAINFALL_CACHE, key)
    if cached is not None:
        return cached

    end = datetime.now(timezone.utc)
    start = end - timedelta(hours=71)
    params = {
        "parameters": "PRECTOTCORR",
        "community": "AG",
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "start": start.strftime("%Y%m%d"),
        "end": end.strftime("%Y%m%d"),
        "format": "JSON",
        "time-standard": "UTC",
    }
    raw = fetch_json(NASA_POWER_URL, params=params, timeout=10)
    if not raw:
        return fetch_openmeteo_rainfall(lat, lon)

    try:
        values = list(raw["properties"]["parameter"]["PRECTOTCORR"].values())
        series = pd.Series([float(v) for v in values if v not in (-999.0, -999)])
    except (KeyError, TypeError, ValueError):
        return fetch_openmeteo_rainfall(lat, lon)

    if series.empty:
        return fetch_openmeteo_rainfall(lat, lon)

    series = series.tail(72)
    result = {
        "rain_24h": float(series.tail(24).sum()),
        "rain_72h": float(series.sum()),
        "rain_max_hourly": float(series.max()),
        "rain_source": "NASA POWER",
    }
    _ttl_set(_RAINFALL_CACHE, key, result, RAINFALL_TTL)
    return result


def get_rainfall_features(lat: float, lon: float, provider: str) -> dict[str, float]:
    if provider == "NASA POWER":
        return fetch_nasa_power_rainfall(lat, lon)
    return fetch_openmeteo_rainfall(lat, lon)


def search_latest_sentinel_scene(minx: float, miny: float, maxx: float, maxy: float) -> dict[str, Any]:
    key = f"sentinel:{round(minx,2)}:{round(miny,2)}:{round(maxx,2)}:{round(maxy,2)}"
    cached = _ttl_get(_SATELLITE_CACHE, key)
    if cached is not None:
        return cached

    now = datetime.now(timezone.utc)
    start = now - timedelta(days=10)
    payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": [minx, miny, maxx, maxy],
        "datetime": f"{start.isoformat()}/{now.isoformat()}",
        "limit": 1,
        "query": {"eo:cloud_cover": {"lt": 35}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
    }
    raw = fetch_json(EARTH_SEARCH_URL, payload=payload, timeout=12)
    if not raw or not raw.get("features"):
        result = {}
    else:
        result = raw["features"][0]
    _ttl_set(_SATELLITE_CACHE, key, result, SATELLITE_TTL)
    return result


def sample_cog_value(asset_href: str, lon: float, lat: float) -> float | None:
    try:
        with rasterio.Env(AWS_NO_SIGN_REQUEST="YES", GDAL_HTTP_TIMEOUT="12",
                          GDAL_HTTP_MAX_RETRY="1", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.tiff"):
            with rasterio.open(asset_href) as dataset:
                transformer = pyproj.Transformer.from_crs("EPSG:4326", dataset.crs, always_xy=True)
                x, y = transformer.transform(lon, lat)
                row, col = dataset.index(x, y)
                row = max(0, min(row, dataset.height - 1))
                col = max(0, min(col, dataset.width - 1))
                window = Window(max(0, col - 1), max(0, row - 1), 3, 3)
                block = dataset.read(1, window=window, boundless=True, masked=True).astype("float32")
                if np.ma.is_masked(block):
                    valid = block.compressed()
                else:
                    valid = block.ravel()
                if valid.size == 0:
                    return None
                return float(valid.mean())
    except Exception:
        return None


def fetch_satellite_features(wkt_geometry: str) -> dict[str, Any]:
    # Use a proper cache key based on centroid coordinates, not WKT prefix
    geometry = gpd.GeoSeries.from_wkt([wkt_geometry], crs="EPSG:4326").iloc[0]
    point = geometry.representative_point()
    lon, lat = float(point.x), float(point.y)
    cache_key = f"sat:{round(lat,3)}:{round(lon,3)}"

    cached = _ttl_get(_SATELLITE_CACHE, cache_key)
    if cached is not None:
        return cached

    minx, miny, maxx, maxy = geometry.bounds
    pad = 0.15
    scene = search_latest_sentinel_scene(minx - pad, miny - pad, maxx + pad, maxy + pad)
    if not scene:
        result = {
            "B3": np.nan, "B8": np.nan, "NDWI": np.nan,
            "cloud_cover": np.nan, "scene_time": None,
            "scene_id": "No recent scene", "satellite_status": "Unavailable",
        }
        _ttl_set(_SATELLITE_CACHE, cache_key, result, SATELLITE_TTL)
        return result

    assets = scene.get("assets", {})
    green_href = assets.get("green", {}).get("href")
    nir_href = assets.get("nir", {}).get("href")

    b3 = sample_cog_value(green_href, lon, lat) if green_href else None
    b8 = sample_cog_value(nir_href, lon, lat) if nir_href else None
    ndwi = np.nan
    if b3 is not None and b8 is not None and (b3 + b8) != 0:
        ndwi = (b3 - b8) / (b3 + b8)

    result = {
        "B3": float(b3) if b3 is not None else np.nan,
        "B8": float(b8) if b8 is not None else np.nan,
        "NDWI": float(ndwi) if not pd.isna(ndwi) else np.nan,
        "cloud_cover": float(scene.get("properties", {}).get("eo:cloud_cover", np.nan)),
        "scene_time": scene.get("properties", {}).get("datetime"),
        "scene_id": scene.get("id", "Unknown scene"),
        "satellite_status": "Live Sentinel-2" if b3 is not None and b8 is not None else "Metadata only",
    }
    _ttl_set(_SATELLITE_CACHE, cache_key, result, SATELLITE_TTL)
    return result


def build_live_observation(
    geography_name: str,
    iso3: str,
    geometry,
    rainfall_provider: str,
    medians: dict[str, float],
) -> dict[str, Any]:
    point = geometry.representative_point()
    lat, lon = get_point_lat_lon(point)
    rainfall = get_rainfall_features(lat, lon, rainfall_provider)
    satellite = fetch_satellite_features(geometry.wkt)

    observation = {
        "name": geography_name,
        "iso3": iso3,
        "latitude": lat,
        "longitude": lon,
        **rainfall,
        **satellite,
    }

    for feature, default_value in medians.items():
        if pd.isna(observation.get(feature)):
            observation[feature] = float(default_value)

    engineered = engineer_model_features(pd.DataFrame([observation]))
    for column in MODEL_FEATURES:
        observation[column] = float(engineered.iloc[0][column])

    observation["data_reliability"] = "High" if satellite["satellite_status"] == "Live Sentinel-2" else "Moderate"
    return observation


def risk_band(score: float) -> str:
    if score >= 0.7:
        return "High"
    if score >= 0.4:
        return "Medium"
    return "Low"


def band_color(score: float) -> str:
    if score >= 0.7:
        return "#c0392b"
    if score >= 0.4:
        return "#f39c12"
    return "#27ae60"


def compute_risk_scores(live_df: pd.DataFrame, model_bundle: dict[str, Any]) -> pd.DataFrame:
    model = model_bundle["model"]
    probabilities = model.predict_proba(live_df[MODEL_FEATURES])[:, 1]

    rainfall_signal = np.clip((live_df["rain_24h"] / 60.0) * 0.55 + (live_df["rain_72h"] / 140.0) * 0.45, 0, 1)
    cloud_penalty = 1 - np.clip(live_df["cloud_cover"].fillna(35) / 100.0, 0, 0.35)

    live_df = live_df.copy()
    live_df["model_probability"] = probabilities
    live_df["rainfall_signal"] = rainfall_signal
    live_df["Risk Score"] = np.clip((probabilities * 0.72 + rainfall_signal * 0.28) * cloud_penalty, 0, 1)
    live_df["Risk Band"] = live_df["Risk Score"].apply(risk_band)
    return live_df.sort_values("Risk Score", ascending=False).reset_index(drop=True)


@lru_cache(maxsize=128)
def load_adm1_regions(iso3: str) -> gpd.GeoDataFrame:
    details = fetch_json(GEOBOUNDARIES_URL.format(iso3=iso3))
    if not details:
        return gpd.GeoDataFrame(columns=["region", "geometry"], geometry="geometry", crs="EPSG:4326")

    geojson_link = details.get("gjDownloadURL")
    if not geojson_link:
        return gpd.GeoDataFrame(columns=["region", "geometry"], geometry="geometry", crs="EPSG:4326")

    raw = fetch_json(geojson_link)
    if not raw or "features" not in raw:
        return gpd.GeoDataFrame(columns=["region", "geometry"], geometry="geometry", crs="EPSG:4326")

    rows: list[dict[str, Any]] = []
    for feature in raw["features"]:
        properties = feature.get("properties", {})
        region_name = (
            properties.get("shapeName")
            or properties.get("name")
            or properties.get("admin1Name")
            or properties.get("ADM1_NAME")
            or "Unknown region"
        )
        geometry = shape(feature["geometry"])
        if geometry.is_empty:
            continue
        rows.append({"region": region_name, "geometry": geometry})

    regions = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    if regions.empty:
        return regions

    regions_3857 = regions.to_crs(epsg=3857)
    regions["area_m2"] = regions_3857.geometry.area
    return regions.sort_values("area_m2", ascending=False).reset_index(drop=True)


def build_country_dataset(
    countries_gdf: gpd.GeoDataFrame,
    rainfall_provider: str,
    medians: dict[str, float],
) -> pd.DataFrame:
    def process_row(row):
        try:
            return build_live_observation(row.country, row.iso3, row.geometry, rainfall_provider, medians)
        except Exception as e:
            print(f"[FloodSight] Skipping {row.iso3}: {e}")
            return None

    with ThreadPoolExecutor(max_workers=25) as executor:
        futures = {executor.submit(process_row, row): row.iso3
                   for row in countries_gdf.itertuples(index=False)}
        rows = []
        for future in futures:
            try:
                result = future.result(timeout=45)
                if result:
                    rows.append(result)
            except Exception as e:
                print(f"[FloodSight] Timeout/error for {futures[future]}: {e}")

    return pd.DataFrame(rows)


def build_region_dataset(
    country_name: str,
    iso3: str,
    rainfall_provider: str,
    medians: dict[str, float],
    max_regions: int,
) -> pd.DataFrame:
    regions = load_adm1_regions(iso3).head(max_regions)
    if regions.empty:
        return pd.DataFrame()

    rows = []
    total = len(regions)

    for idx, row in enumerate(regions.itertuples(index=False), start=1):
        live_row = build_live_observation(row.region, iso3, row.geometry, rainfall_provider, medians)
        live_row["Country"] = country_name
        rows.append(live_row)

    return pd.DataFrame(rows)


