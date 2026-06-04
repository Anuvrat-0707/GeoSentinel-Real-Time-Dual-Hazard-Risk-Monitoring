from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
import sys
import os
import uvicorn
import geopandas as gpd
import pandas as pd

# Add parent dir to path so we can import core
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from backend import core
from backend import wildfire_core

# Global cache for data
DATA_CACHE = {
    "model_bundle": None,
    "world_boundaries": None,
    "scan_status": None,
    "country_scores": None,
    "country_list": [],
    "current_continent": "Asia",
    # Wildfire cache
    "wf_country_scores": None,
    "wf_current_continent": "Asia",
    "wf_current_continent_cached": None,
    "wf_ndvi_enriched_for": None,  # tracks which continent has completed NDVI enrichment
    "wf_scan_running": False,       # prevents duplicate background scans
}

def get_data_cache():
    """Lazy-initializes the AI model and geodata so the server starts instantly."""
    if DATA_CACHE["model_bundle"] is None:
        try:
            print("Lazy-initializing FloodSight AI Cluster...")
            DATA_CACHE["model_bundle"] = core.train_flood_model()
            DATA_CACHE["world_boundaries"] = core.load_world_boundaries()
            print("Cluster Ready!")
        except Exception as e:
            # Fallback for dev: ensure we don't crash the server
            print(f"Cluster Boot Error: {e}")
            # Initialize with empty/dummy if needed
    return DATA_CACHE


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Server starts instantly now. No more startup timeouts.
    yield
    pass

app = FastAPI(title="FloodSight Atlas API", lifespan=lifespan)

# Allow React frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Since it's dev, allow all
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    cache = get_data_cache()
    return {
        "status": "online",
        "boundaries_loaded": cache["world_boundaries"] is not None,
        "model_trained": cache["model_bundle"] is not None,
        "countries_in_cache": len(cache["country_scores"]) if cache["country_scores"] is not None else 0,
        "current_continent": cache["current_continent"]
    }


@app.get("/api/scan")
def get_scan_status(continent: str = "Asia"):
    cache = get_data_cache()
    scores = cache.get("country_scores")
    
    if scores is None:
        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "countriesScanned": 0,
            "highRiskCount": 0,
            "mediumRiskCount": 0,
            "lowRiskCount": 0,
            "satelliteCoverage": 0.0,
            "averageRisk": 0.0,
            "topCountry": "N/A",
            "topCountryScore": 0.0,
            "rainfallProvider": "NASA POWER",
            "continent": continent,
            "status": "Initializing Engine..."
        }
    
    df = scores
    high_count = int((df["Risk Band"] == "High").sum())
    medium_count = int((df["Risk Band"] == "Medium").sum())
    low_count = int((df["Risk Band"] == "Low").sum())
    top_name = str(df.iloc[0]["name"]) if not df.empty else "N/A"
    top_score = float(df.iloc[0]["Risk Score"]) if not df.empty else 0.0
    avg_risk = float(df["Risk Score"].mean())
    sat_cov = float((df["satellite_status"] == "Live Sentinel-2").mean() * 100)
    countries_scanned = len(df)

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "countriesScanned": countries_scanned,
        "highRiskCount": high_count,
        "mediumRiskCount": medium_count,
        "lowRiskCount": low_count,
        "satelliteCoverage": sat_cov,
        "averageRisk": avg_risk,
        "topCountry": top_name,
        "topCountryScore": top_score,
        "rainfallProvider": "NASA POWER",
        "continent": cache.get("current_continent", continent)
    }

@app.get("/api/countries")
def get_countries(continent: str = "Asia", provider: str = "NASA POWER"):
    cache = get_data_cache()
    world: gpd.GeoDataFrame = cache["world_boundaries"]
    bundle = cache["model_bundle"]
    
    if world is None or bundle is None:
        return []

    if continent != "All":
        continent_countries = world[world["continent"] == continent].copy()
    else:
        # For 'All' (Global Scan), we take the top 30 largest countries to keep it fast
        continent_countries = world.sort_values("area_m2", ascending=False).head(30).copy() if "area_m2" in world.columns else world.head(30).copy()

    # REMOVED: 10-country limit. We now scan the fully filtered continent.
        
    DATA_CACHE["current_continent"] = continent

    # Get data
    live_df = core.build_country_dataset(
        continent_countries, 
        provider, 
        bundle["medians"]
    )
    
    scored_df = core.compute_risk_scores(live_df, bundle)
    cache["country_scores"] = scored_df
    
    # Format into dicts combining the geometry (centroids) and scores
    results = []
    for _, row in scored_df.iterrows():
        # Get coordinates from the world dataset
        iso = row["iso3"]
        country_geo = continent_countries[continent_countries["iso3"] == iso]
        lat, lon = 0.0, 0.0
        if not country_geo.empty:
            pt = country_geo.iloc[0].geometry.representative_point()
            lat = pt.y
            lon = pt.x

        results.append({
            "name": row["name"],
            "iso3": row["iso3"],
            "continent": continent, # simplified
            "riskScore": float(row["Risk Score"]),
            "riskBand": row["Risk Band"],
            "modelProbability": float(row["model_probability"]),
            "rainfall24h": float(row["rain_24h"]),
            "rainfall72h": float(row["rain_72h"]),
            "rainMaxHourly": float(row["rain_max_hourly"]),
            "rainSource": str(row["rain_source"]),
            "cloudCover": float(row["cloud_cover"]) if not pd.isna(row["cloud_cover"]) else 35.0,
            "sceneTime": str(row["scene_time"]) if pd.notna(row["scene_time"]) else None,
            "sceneId": str(row.get("scene_id", "")),
            "satelliteStatus": str(row["satellite_status"]),
            "dataReliability": str(row.get("data_reliability", "Moderate")),
            "latitude": float(lat),
            "longitude": float(lon)
        })

    return results

@app.get("/api/regions")
async def get_regions(country: str, max_regions: int = 15, provider: str = "NASA POWER"):
    import asyncio
    cache = get_data_cache()
    iso3 = country
    world = cache["world_boundaries"]
    if world is None:
        return []
    country_row = world[world["iso3"] == iso3]
    if country_row.empty:
        return []
    country_name = country_row.iloc[0].country

    loop = asyncio.get_event_loop()
    live_df = await loop.run_in_executor(
        None,
        lambda: core.build_region_dataset(
            country_name, iso3, provider,
            DATA_CACHE["model_bundle"]["medians"], max_regions
        )
    )

    if live_df.empty:
        return []

    scored_df = core.compute_risk_scores(live_df, DATA_CACHE["model_bundle"])
    results = []
    for _, row in scored_df.iterrows():
        results.append({
            "name": row["name"],
            "country": str(row["Country"]),
            "iso3": iso3,
            "riskScore": float(row["Risk Score"]),
            "riskBand": row["Risk Band"],
            "modelProbability": float(row["model_probability"]),
            "rainfall24h": float(row["rain_24h"]),
            "rainfall72h": float(row["rain_72h"]),
            "rainMaxHourly": float(row["rain_max_hourly"]),
            "rainSource": str(row["rain_source"]),
            "cloudCover": float(row["cloud_cover"]) if not pd.isna(row["cloud_cover"]) else 35.0,
            "sceneTime": str(row["scene_time"]) if pd.notna(row["scene_time"]) else None,
            "satelliteStatus": str(row["satellite_status"]),
            "dataReliability": str(row.get("data_reliability", "Moderate")),
            "latitude": float(row["latitude"]),
            "longitude": float(row["longitude"])
        })
    return results

@app.post("/api/refresh")
def trigger_refresh(continent: str = "Asia", provider: str = "NASA POWER", background_tasks: BackgroundTasks = None):
    """Clear TTL caches and trigger a fresh background scan for near-real-time data."""
    # Wipe rainfall and satellite TTL caches so next scan fetches live data
    core._RAINFALL_CACHE.clear()
    core._SATELLITE_CACHE.clear()
    # Also clear the country scores so /api/scan reflects fresh data
    DATA_CACHE["country_scores"] = None
    DATA_CACHE["current_continent"] = continent

    def _rescan():
        try:
            cache = get_data_cache()
            world = cache["world_boundaries"]
            bundle = cache["model_bundle"]
            if world is None or bundle is None:
                return
            continent_countries = world[world["continent"] == continent].copy() if continent != "All" else world.copy()
            live_df = core.build_country_dataset(continent_countries, provider, bundle["medians"])
            scored_df = core.compute_risk_scores(live_df, bundle)
            DATA_CACHE["country_scores"] = scored_df
            DATA_CACHE["current_continent"] = continent
            print(f"[FloodSight] Background refresh complete: {len(scored_df)} countries scanned")
        except Exception as e:
            print(f"[FloodSight] Background refresh error: {e}")

    if background_tasks:
        background_tasks.add_task(_rescan)
    return {"status": "refresh_triggered", "continent": continent}


@app.get("/api/wildfire/scan")
def get_wildfire_scan(continent: str = "Asia"):
    scores = DATA_CACHE.get("wf_country_scores")
    if scores is None:
        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "countriesScanned": 0,
            "highRiskCount": 0,
            "mediumRiskCount": 0,
            "lowRiskCount": 0,
            "averageRisk": 0.0,
            "topCountry": "N/A",
            "topCountryScore": 0.0,
            "continent": continent,
            "status": "Initializing Wildfire Engine...",
        }
    df = scores
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "countriesScanned": len(df),
        "highRiskCount": int((df["riskBand"] == "High").sum()),
        "mediumRiskCount": int((df["riskBand"] == "Medium").sum()),
        "lowRiskCount": int((df["riskBand"] == "Low").sum()),
        "averageRisk": float(df["riskScore"].mean()),
        "topCountry": str(df.iloc[0]["name"]) if not df.empty else "N/A",
        "topCountryScore": float(df.iloc[0]["riskScore"]) if not df.empty else 0.0,
        "continent": DATA_CACHE.get("wf_current_continent", continent),
    }


@app.get("/api/wildfire/countries")
async def get_wildfire_countries(continent: str = "Asia", background_tasks: BackgroundTasks = None):
    import threading

    cache = get_data_cache()
    world: gpd.GeoDataFrame = cache["world_boundaries"]
    if world is None:
        return []

    if continent != "All":
        subset = world[world["continent"] == continent].copy()
    else:
        subset = world.sort_values("area_m2", ascending=False).head(30).copy() if "area_m2" in world.columns else world.head(30).copy()

    DATA_CACHE["wf_current_continent"] = continent

    cached_scores = DATA_CACHE.get("wf_country_scores")
    cached_continent = DATA_CACHE.get("wf_current_continent_cached")
    scan_running = DATA_CACHE.get("wf_scan_running", False)

    # Return cached data immediately if available for this continent
    if cached_scores is not None and not cached_scores.empty and cached_continent == continent:
        df = cached_scores
    else:
        # No cache — trigger background scan and return empty immediately
        # Frontend will auto-refetch every 90s to pick up results
        if not scan_running:
            DATA_CACHE["wf_scan_running"] = True

            def _scan_and_cache():
                try:
                    df_new = wildfire_core.build_wildfire_lst_only(subset)
                    DATA_CACHE["wf_country_scores"] = df_new
                    DATA_CACHE["wf_current_continent_cached"] = continent
                    DATA_CACHE["wf_ndvi_enriched_for"] = None
                    print(f"[Wildfire] Background scan complete: {len(df_new)} countries")
                    # Phase 2: NDVI enrichment
                    wildfire_core.enrich_with_ndvi(subset, continent, DATA_CACHE)
                    DATA_CACHE["wf_ndvi_enriched_for"] = continent
                except Exception as e:
                    print(f"[Wildfire] Background scan error: {e}")
                finally:
                    DATA_CACHE["wf_scan_running"] = False

            t = threading.Thread(target=_scan_and_cache, daemon=True)
            t.start()

        return []  # Return empty — frontend refetches in 90s

    if df.empty:
        return []

    df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
    results = []
    for _, row in df.iterrows():
        iso = row["iso3"]
        lat, lon = float(row["latitude"]), float(row["longitude"])
        country_geo = subset[subset["iso3"] == iso]
        if not country_geo.empty:
            pt = country_geo.iloc[0].geometry.representative_point()
            lat, lon = float(pt.y), float(pt.x)
        row_continent = str(row.get("continent", continent)) or continent
        results.append({
            "name": row["name"],
            "iso3": iso,
            "continent": row_continent,
            "riskScore": float(row["riskScore"]),
            "riskBand": row["riskBand"],
            "ndvi": float(row["ndvi"]) if row["ndvi"] is not None and not pd.isna(row["ndvi"]) else None,
            "lstMean": float(row["lstMean"]),
            "lstMax": float(row["lstMax"]),
            "lstSource": str(row["lstSource"]),
            "cloudCover": float(row["cloudCover"]) if not pd.isna(row["cloudCover"]) else 50.0,
            "sceneTime": str(row["sceneTime"]) if row["sceneTime"] else None,
            "satelliteStatus": str(row["satelliteStatus"]),
            "dataReliability": str(row["dataReliability"]),
            "latitude": float(lat),
            "longitude": float(lon),
        })
    return results


@app.get("/api/wildfire/regions")
async def get_wildfire_regions(country: str, max_regions: int = 15):
    import threading
    import asyncio
    cache = get_data_cache()
    world = cache["world_boundaries"]
    if world is None:
        return []
    country_row = world[world["iso3"] == country]
    if country_row.empty:
        return []
    country_name = str(country_row.iloc[0].country)

    region_cache_key = f"wf_regions_{country}"
    cached_regions = DATA_CACHE.get(region_cache_key)
    if cached_regions is not None and not cached_regions.empty:
        df = cached_regions
    else:
        try:
            loop = asyncio.get_running_loop()
            df = await loop.run_in_executor(
                None,
                wildfire_core.build_wildfire_regions,
                country_name, country, max_regions,
            )
        except Exception as e:
            print(f"[Wildfire] Region fetch error for {country}: {e}")
            return []

        if df is None or df.empty:
            print(f"[Wildfire] build_wildfire_regions returned empty for {country}")
            return []

        DATA_CACHE[region_cache_key] = df
        print(f"[Wildfire] Cached {len(df)} regions for {country}")

        # Background re-enrichment for any regions that missed NDVI
        t = threading.Thread(
            target=wildfire_core.enrich_regions_with_ndvi,
            args=(country_name, country, max_regions, DATA_CACHE, region_cache_key),
            daemon=True,
        )
        t.start()

    if df.empty:
        return []
    df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
    results = []
    for _, row in df.iterrows():
        results.append({
            "name": row["name"],
            "country": str(row.get("country", country_name)),
            "iso3": country,
            "riskScore": float(row["riskScore"]),
            "riskBand": row["riskBand"],
            "ndvi": float(row["ndvi"]) if row["ndvi"] is not None and not pd.isna(row["ndvi"]) else None,
            "ndviSource": str(row["ndviSource"]) if row.get("ndviSource") else None,
            "lstMean": float(row["lstMean"]),
            "lstMax": float(row["lstMax"]),
            "lstSource": str(row["lstSource"]),
            "cloudCover": float(row["cloudCover"]) if not pd.isna(row["cloudCover"]) else 50.0,
            "sceneTime": str(row["sceneTime"]) if row["sceneTime"] else None,
            "satelliteStatus": str(row["satelliteStatus"]),
            "dataReliability": str(row["dataReliability"]),
            "latitude": float(row["latitude"]),
            "longitude": float(row["longitude"]),
        })
    return results


@app.post("/api/wildfire/refresh")
def wildfire_refresh(continent: str = "Asia", background_tasks: BackgroundTasks = None):
    wildfire_core._WF_LST_CACHE.clear()
    wildfire_core._WF_NDVI_CACHE.clear()
    DATA_CACHE["wf_country_scores"] = None
    DATA_CACHE["wf_current_continent"] = continent
    DATA_CACHE["wf_current_continent_cached"] = None
    DATA_CACHE["wf_ndvi_enriched_for"] = None

    def _rescan():
        try:
            cache = get_data_cache()
            world = cache["world_boundaries"]
            if world is None:
                return
            subset = world[world["continent"] == continent].copy() if continent != "All" else world.copy()
            df = wildfire_core.build_wildfire_country_dataset(subset)
            df = df.sort_values("riskScore", ascending=False).reset_index(drop=True)
            DATA_CACHE["wf_country_scores"] = df
            DATA_CACHE["wf_current_continent"] = continent
            print(f"[Wildfire] Refresh complete: {len(df)} countries scanned")
        except Exception as e:
            print(f"[Wildfire] Refresh error: {e}")

    if background_tasks:
        background_tasks.add_task(_rescan)
    return {"status": "wildfire_refresh_triggered", "continent": continent}


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8001, reload=True)
