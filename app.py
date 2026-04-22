from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import folium
import geopandas as gpd
import numpy as np
import pandas as pd
import pyproj
import rasterio
import requests
import streamlit as st
from rasterio.windows import Window
from shapely.geometry import shape
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from streamlit_folium import st_folium


st.set_page_config(page_title="AI Flood Risk Monitoring System", layout="wide")

TRAINING_DATA_PATH = "flood_training_samples.csv"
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


def inject_theme() -> None:
    st.markdown(
        """
        <style>
        :root {
            --bg: #f4efe4;
            --paper: rgba(255, 250, 239, 0.86);
            --ink: #1f2d1f;
            --muted: #576652;
            --forest: #214b34;
            --moss: #5d7a45;
            --sand: #d2b17a;
            --alert: #a63d2f;
            --warning: #c97b18;
            --line: rgba(33, 75, 52, 0.16);
        }
        .stApp {
            background:
                radial-gradient(circle at top left, rgba(74, 119, 83, 0.20), transparent 28%),
                radial-gradient(circle at top right, rgba(210, 177, 122, 0.28), transparent 22%),
                linear-gradient(180deg, #efe6d4 0%, #f6f1e7 45%, #f3eee4 100%);
            color: var(--ink);
        }
        [data-testid="stSidebar"] {
            background: linear-gradient(180deg, #1c3929 0%, #284b39 100%);
            border-right: 1px solid rgba(255,255,255,0.06);
        }
        [data-testid="stSidebar"] * {
            color: #f8f1e2 !important;
        }
        .block-container {
            padding-top: 2rem;
            padding-bottom: 3rem;
        }
        .hero-shell {
            position: relative;
            overflow: hidden;
            padding: 2.1rem 2rem 1.9rem 2rem;
            border-radius: 28px;
            background:
                linear-gradient(135deg, rgba(24, 55, 39, 0.96), rgba(39, 81, 58, 0.92)),
                linear-gradient(135deg, rgba(210, 177, 122, 0.15), transparent);
            box-shadow: 0 30px 60px rgba(27, 46, 36, 0.20);
            border: 1px solid rgba(255,255,255,0.08);
            margin-bottom: 1.2rem;
        }
        .hero-shell::after {
            content: "";
            position: absolute;
            inset: auto -10% -35% auto;
            width: 320px;
            height: 320px;
            background: radial-gradient(circle, rgba(210, 177, 122, 0.28), transparent 68%);
        }
        .hero-kicker {
            display: inline-block;
            padding: 0.4rem 0.8rem;
            border-radius: 999px;
            background: rgba(255, 245, 225, 0.12);
            color: #f5e7c6;
            font-size: 0.8rem;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            margin-bottom: 0.8rem;
        }
        .hero-title {
            font-size: 3rem;
            line-height: 1.05;
            font-weight: 800;
            color: #fff7ea;
            margin-bottom: 0.8rem;
            max-width: 12ch;
        }
        .hero-copy {
            color: rgba(255, 247, 234, 0.86);
            font-size: 1.02rem;
            line-height: 1.7;
            max-width: 68ch;
            margin-bottom: 1.2rem;
        }
        .hero-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 0.8rem;
        }
        .mini-card, .section-card, .story-card {
            border-radius: 22px;
            border: 1px solid var(--line);
            background: var(--paper);
            backdrop-filter: blur(10px);
            box-shadow: 0 18px 36px rgba(48, 63, 49, 0.08);
        }
        .mini-card {
            padding: 1rem 1rem 0.9rem 1rem;
        }
        .mini-label {
            color: rgba(255, 247, 234, 0.72);
            font-size: 0.8rem;
            text-transform: uppercase;
            letter-spacing: 0.08em;
        }
        .mini-value {
            color: #fff8ee;
            font-size: 1.5rem;
            font-weight: 700;
            margin-top: 0.2rem;
        }
        .mini-note {
            color: rgba(255, 247, 234, 0.75);
            font-size: 0.86rem;
            margin-top: 0.2rem;
        }
        .section-card {
            padding: 1.2rem 1.2rem 1rem 1.2rem;
            margin-bottom: 1rem;
        }
        .story-card {
            padding: 1.1rem 1.1rem 0.95rem 1.1rem;
            min-height: 100%;
        }
        .section-eyebrow {
            color: var(--moss);
            text-transform: uppercase;
            letter-spacing: 0.08em;
            font-size: 0.78rem;
            font-weight: 700;
        }
        .section-title {
            color: var(--forest);
            font-size: 1.35rem;
            font-weight: 800;
            margin: 0.2rem 0 0.55rem 0;
        }
        .section-copy {
            color: var(--muted);
            line-height: 1.7;
            font-size: 0.96rem;
        }
        .hazard-pill {
            display: inline-block;
            padding: 0.35rem 0.7rem;
            margin: 0.2rem 0.35rem 0 0;
            border-radius: 999px;
            font-size: 0.82rem;
            font-weight: 700;
            background: rgba(33, 75, 52, 0.08);
            color: var(--forest);
            border: 1px solid rgba(33, 75, 52, 0.12);
        }
        .accuracy-strip {
            border-left: 5px solid var(--forest);
            padding: 0.9rem 1rem;
            background: rgba(255, 248, 235, 0.7);
            border-radius: 16px;
            margin-top: 0.7rem;
        }
        .accuracy-title {
            color: var(--forest);
            font-weight: 800;
            margin-bottom: 0.25rem;
        }
        .accuracy-copy {
            color: var(--muted);
            line-height: 1.65;
            font-size: 0.95rem;
        }
        div[data-testid="stMetric"] {
            background: rgba(255, 250, 239, 0.82);
            border: 1px solid var(--line);
            border-radius: 20px;
            padding: 0.9rem 1rem;
            box-shadow: 0 14px 26px rgba(48, 63, 49, 0.08);
        }
        div[data-testid="stDataFrame"] {
            border-radius: 20px;
            overflow: hidden;
            border: 1px solid var(--line);
            box-shadow: 0 16px 30px rgba(48, 63, 49, 0.06);
        }
        .stTabs [data-baseweb="tab-list"] {
            gap: 0.5rem;
        }
        .stTabs [data-baseweb="tab"] {
            border-radius: 999px;
            padding: 0.6rem 1rem;
            background: rgba(33, 75, 52, 0.05);
        }
        @media (max-width: 900px) {
            .hero-title { font-size: 2.25rem; }
            .hero-grid { grid-template-columns: 1fr; }
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_hero(model_bundle: dict[str, Any], continent: str, rainfall_provider: str) -> None:
    st.markdown(
        f"""
        <section class="hero-shell">
            <div class="hero-kicker">Natural Hazard Intelligence Platform</div>
            <div class="hero-title">FloodSight Atlas</div>
            <div class="hero-copy">
                A near real-time environmental risk website for flood monitoring. We combine recent Sentinel-2
                surface conditions, precipitation intensity, and machine learning to rank flood pressure across
                countries and regions. The design is built to grow into a multi-hazard system, with wildfire
                integration planned next.
            </div>
            <div class="hero-grid">
                <div class="mini-card">
                    <div class="mini-label">Active layer</div>
                    <div class="mini-value">Flood</div>
                    <div class="mini-note">Wildfire-ready architecture for the next module</div>
                </div>
                <div class="mini-card">
                    <div class="mini-label">Current focus</div>
                    <div class="mini-value">{continent}</div>
                    <div class="mini-note">Regional drill-down with real GIS boundaries</div>
                </div>
                <div class="mini-card">
                    <div class="mini-label">Rainfall feed</div>
                    <div class="mini-value">{rainfall_provider}</div>
                    <div class="mini-note">Recent precipitation pressure blended into live risk</div>
                </div>
            </div>
        </section>
        """,
        unsafe_allow_html=True,
    )

    st.markdown(
        f"""
        <div class="section-card">
            <div class="section-eyebrow">Accuracy Reality Check</div>
            <div class="section-title">What the model accuracy really means</div>
            <div class="section-copy">
                The current validated accuracy is <strong>{model_bundle['accuracy'] * 100:.1f}%</strong> on a held-out split
                from the training sample file. That is useful as an internal model health signal, but it is not the same
                as proven operational accuracy in the real world. Because the live app combines external rainfall feeds,
                recent Sentinel imagery, and sampled representative points, the real field performance may be lower or
                vary by geography, season, cloud cover, and flood type.
            </div>
            <div class="accuracy-strip">
                <div class="accuracy-title">Practical interpretation</div>
                <div class="accuracy-copy">
                    Treat this platform as a decision-support and monitoring system, not as ground-truth flood confirmation.
                    A stronger claim would require independent event labels, time-based validation, and comparison against
                    actual observed flood extents.
                </div>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_project_story() -> None:
    left, right = st.columns([1.25, 1])
    with left:
        st.markdown(
            """
            <div class="story-card">
                <div class="section-eyebrow">What This Project Does</div>
                <div class="section-title">AI-assisted monitoring for emerging flood pressure</div>
                <div class="section-copy">
                    This project watches environmental conditions that often precede or accompany flooding. It pulls
                    recent precipitation, inspects recent satellite observations for surface-water-related signals, and
                    runs an ML model to estimate whether the current environmental state looks flood-prone.
                    The result is a ranked monitoring view for countries and regions rather than a static report.
                </div>
                <div style="margin-top:0.75rem;">
                    <span class="hazard-pill">Satellite-derived water signal</span>
                    <span class="hazard-pill">Recent rainfall pressure</span>
                    <span class="hazard-pill">Country + region drill-down</span>
                    <span class="hazard-pill">Interactive map intelligence</span>
                    <span class="hazard-pill">Future wildfire slot</span>
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with right:
        st.markdown(
            """
            <div class="story-card">
                <div class="section-eyebrow">System Flow</div>
                <div class="section-title">How the platform works right now</div>
                <div class="section-copy">
                    1. Load historical flood training samples.<br>
                    2. Engineer additional spectral features from B3, B8, and NDWI.<br>
                    3. Train and validate a Random Forest classifier.<br>
                    4. Pull live rainfall for selected geographies.<br>
                    5. Search recent Sentinel-2 scenes and sample band values.<br>
                    6. Score countries and regions and render them on a hazard map.
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )


def build_session() -> requests.Session:
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": "ai-flood-monitor/2.0",
            "Accept": "application/json",
        }
    )
    return session


@st.cache_resource(show_spinner=False)
def get_session() -> requests.Session:
    return build_session()


def fetch_json(url: str, *, params: dict[str, Any] | None = None, payload: dict[str, Any] | None = None) -> Any:
    session = get_session()
    try:
        if payload is None:
            response = session.get(url, params=params, timeout=45)
        else:
            response = session.post(url, params=params, json=payload, timeout=45)
        response.raise_for_status()
        return response.json()
    except requests.RequestException:
        return None


def fetch_text(url: str) -> str | None:
    session = get_session()
    try:
        response = session.get(url, timeout=45)
        response.raise_for_status()
        return response.text
    except requests.RequestException:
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


@st.cache_data(show_spinner=False)
def load_training_data() -> pd.DataFrame:
    training = pd.read_csv(TRAINING_DATA_PATH)
    training.columns = training.columns.str.strip()
    return training


@st.cache_resource(show_spinner=True)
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


@st.cache_data(ttl=24 * 60 * 60, show_spinner=False)
def load_world_boundaries() -> gpd.GeoDataFrame:
    raw = fetch_json(WORLD_GEOJSON_URL)
    if not raw or "features" not in raw:
        raise RuntimeError("Unable to load Natural Earth country boundaries.")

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


@st.cache_data(ttl=60 * 60, show_spinner=False)
def fetch_openmeteo_rainfall(lat: float, lon: float) -> dict[str, float]:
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
        return {"rain_24h": 0.0, "rain_72h": 0.0, "rain_max_hourly": 0.0, "rain_source": "Open-Meteo unavailable"}

    values = [float(v or 0.0) for v in raw["hourly"].get("precipitation", [])]
    if not values:
        return {"rain_24h": 0.0, "rain_72h": 0.0, "rain_max_hourly": 0.0, "rain_source": "Open-Meteo empty"}

    series = pd.Series(values[-72:])
    return {
        "rain_24h": float(series.tail(24).sum()),
        "rain_72h": float(series.sum()),
        "rain_max_hourly": float(series.max()),
        "rain_source": "Open-Meteo",
    }


@st.cache_data(ttl=6 * 60 * 60, show_spinner=False)
def fetch_nasa_power_rainfall(lat: float, lon: float) -> dict[str, float]:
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
    raw = fetch_json(NASA_POWER_URL, params=params)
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
    return {
        "rain_24h": float(series.tail(24).sum()),
        "rain_72h": float(series.sum()),
        "rain_max_hourly": float(series.max()),
        "rain_source": "NASA POWER",
    }


def get_rainfall_features(lat: float, lon: float, provider: str) -> dict[str, float]:
    if provider == "NASA POWER":
        return fetch_nasa_power_rainfall(lat, lon)
    return fetch_openmeteo_rainfall(lat, lon)


@st.cache_data(ttl=2 * 60 * 60, show_spinner=False)
def search_latest_sentinel_scene(minx: float, miny: float, maxx: float, maxy: float) -> dict[str, Any]:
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
    raw = fetch_json(EARTH_SEARCH_URL, payload=payload)
    if not raw or not raw.get("features"):
        return {}
    return raw["features"][0]


def sample_cog_value(asset_href: str, lon: float, lat: float) -> float | None:
    try:
        with rasterio.Env(AWS_NO_SIGN_REQUEST="YES"):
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


@st.cache_data(ttl=2 * 60 * 60, show_spinner=False)
def fetch_satellite_features(wkt_geometry: str) -> dict[str, Any]:
    geometry = gpd.GeoSeries.from_wkt([wkt_geometry], crs="EPSG:4326").iloc[0]
    point = geometry.representative_point()
    lon, lat = float(point.x), float(point.y)

    minx, miny, maxx, maxy = geometry.bounds
    pad = 0.15
    scene = search_latest_sentinel_scene(minx - pad, miny - pad, maxx + pad, maxy + pad)
    if not scene:
        return {
            "B3": np.nan,
            "B8": np.nan,
            "NDWI": np.nan,
            "cloud_cover": np.nan,
            "scene_time": None,
            "scene_id": "No recent scene",
            "satellite_status": "Unavailable",
        }

    assets = scene.get("assets", {})
    green_href = assets.get("green", {}).get("href")
    nir_href = assets.get("nir", {}).get("href")

    b3 = sample_cog_value(green_href, lon, lat) if green_href else None
    b8 = sample_cog_value(nir_href, lon, lat) if nir_href else None
    ndwi = np.nan
    if b3 is not None and b8 is not None and (b3 + b8) != 0:
        ndwi = (b3 - b8) / (b3 + b8)

    return {
        "B3": float(b3) if b3 is not None else np.nan,
        "B8": float(b8) if b8 is not None else np.nan,
        "NDWI": float(ndwi) if not pd.isna(ndwi) else np.nan,
        "cloud_cover": float(scene.get("properties", {}).get("eo:cloud_cover", np.nan)),
        "scene_time": scene.get("properties", {}).get("datetime"),
        "scene_id": scene.get("id", "Unknown scene"),
        "satellite_status": "Live Sentinel-2" if b3 is not None and b8 is not None else "Metadata only",
    }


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


@st.cache_data(ttl=24 * 60 * 60, show_spinner=False)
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
    rows = []
    progress = st.progress(0, text="Collecting live country observations...")
    total = len(countries_gdf)

    for idx, row in enumerate(countries_gdf.itertuples(index=False), start=1):
        rows.append(build_live_observation(row.country, row.iso3, row.geometry, rainfall_provider, medians))
        progress.progress(idx / total, text=f"Collecting live country observations... {idx}/{total}")

    progress.empty()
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
    progress = st.progress(0, text=f"Collecting live region observations for {country_name}...")
    total = len(regions)

    for idx, row in enumerate(regions.itertuples(index=False), start=1):
        live_row = build_live_observation(row.region, iso3, row.geometry, rainfall_provider, medians)
        live_row["Country"] = country_name
        rows.append(live_row)
        progress.progress(idx / total, text=f"Collecting live region observations for {country_name}... {idx}/{total}")

    progress.empty()
    return pd.DataFrame(rows)


def render_country_map(scored_countries: gpd.GeoDataFrame) -> None:
    center = [float(scored_countries.geometry.centroid.y.mean()), float(scored_countries.geometry.centroid.x.mean())]
    fmap = folium.Map(location=center, zoom_start=2, tiles="CartoDB positron")

    for _, row in scored_countries.iterrows():
        feature = {
            "type": "Feature",
            "geometry": row["geometry"].__geo_interface__,
            "properties": {
                "country": row["country"],
                "risk_score": round(float(row["Risk Score"]), 3),
                "risk_band": row["Risk Band"],
            },
        }
        folium.GeoJson(
            data=feature,
            style_function=lambda feat, color=band_color(float(row["Risk Score"])): {
                "fillColor": color,
                "color": "#2c3e50",
                "weight": 1,
                "fillOpacity": 0.55,
            },
            tooltip=folium.GeoJsonTooltip(fields=["country", "risk_band", "risk_score"], aliases=["Country", "Band", "Score"]),
        ).add_to(fmap)

    st_folium(fmap, width=None, height=520)


def render_region_map(country_geometry, scored_regions: gpd.GeoDataFrame) -> None:
    center_point = country_geometry.representative_point()
    fmap = folium.Map(location=[center_point.y, center_point.x], zoom_start=5, tiles="CartoDB positron")

    for _, row in scored_regions.iterrows():
        feature = {
            "type": "Feature",
            "geometry": row["geometry"].__geo_interface__,
            "properties": {
                "region": row["region"],
                "risk_score": round(float(row["Risk Score"]), 3),
                "risk_band": row["Risk Band"],
            },
        }
        folium.GeoJson(
            data=feature,
            style_function=lambda feat, color=band_color(float(row["Risk Score"])): {
                "fillColor": color,
                "color": "#34495e",
                "weight": 1,
                "fillOpacity": 0.5,
            },
            tooltip=folium.GeoJsonTooltip(fields=["region", "risk_band", "risk_score"], aliases=["Region", "Band", "Score"]),
        ).add_to(fmap)

    st_folium(fmap, width=None, height=460)


with st.sidebar:
    st.header("Controls")
    rainfall_provider = st.selectbox("Rainfall provider", ["NASA POWER", "Open-Meteo"])
    continent = st.selectbox("Continent", SUPPORTED_CONTINENTS, index=SUPPORTED_CONTINENTS.index("Asia"))
    max_regions = st.slider("Regions to analyse in selected country", min_value=5, max_value=20, value=10)


model_bundle = train_flood_model()
world = load_world_boundaries()
continent_countries = world[world["continent"] == continent].copy()

country_options = continent_countries["country"].tolist()
default_country = "India" if "India" in country_options else country_options[0]

with st.sidebar:
    selected_country = st.selectbox("Country for region drill-down", country_options, index=country_options.index(default_country))


inject_theme()
render_hero(model_bundle, continent, rainfall_provider)
render_project_story()

country_live = build_country_dataset(continent_countries, rainfall_provider, model_bundle["medians"])
country_scores = compute_risk_scores(country_live, model_bundle)
country_map_df = continent_countries.merge(country_scores, left_on=["country", "iso3"], right_on=["name", "iso3"], how="left")

selected_country_geometry = continent_countries.loc[continent_countries["country"] == selected_country, "geometry"].iloc[0]
selected_country_iso3 = continent_countries.loc[continent_countries["country"] == selected_country, "iso3"].iloc[0]

region_live = build_region_dataset(
    selected_country,
    selected_country_iso3,
    rainfall_provider,
    model_bundle["medians"],
    max_regions,
)
region_scores = compute_risk_scores(region_live, model_bundle) if not region_live.empty else pd.DataFrame()

high_risk_count = int((country_scores["Risk Band"] == "High").sum())
satellite_live_pct = (country_scores["satellite_status"] == "Live Sentinel-2").mean() * 100
mean_risk = country_scores["Risk Score"].mean() * 100
top_country = country_scores.iloc[0]["name"] if not country_scores.empty else "N/A"
top_country_score = country_scores.iloc[0]["Risk Score"] * 100 if not country_scores.empty else 0.0

col1, col2, col3, col4 = st.columns(4)
col1.metric("Validated model accuracy", f"{model_bundle['accuracy'] * 100:.1f}%")
col2.metric("Countries monitored", f"{len(country_scores)}")
col3.metric("High-alert countries", high_risk_count)
col4.metric("Average regional pressure", f"{mean_risk:.1f}%")

tabs = st.tabs(["Situation Room", "Geographic Intelligence", "Methodology"])

with tabs[0]:
    st.markdown(
        f"""
        <div class="section-card">
            <div class="section-eyebrow">Live Situation Summary</div>
            <div class="section-title">What the dashboard is seeing now</div>
            <div class="section-copy">
                The current scan ranks <strong>{len(country_scores)}</strong> countries in <strong>{continent}</strong>.
                The highest current score is <strong>{top_country}</strong> at <strong>{top_country_score:.1f}%</strong>.
                Satellite live coverage is <strong>{satellite_live_pct:.0f}%</strong> for this run, and the country table
                blends model output with short-window rainfall pressure so recent storm activity is not ignored.
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    situation_left, situation_right = st.columns([1.2, 0.8])
    with situation_left:
        st.subheader(f"{continent} Country Risk Ranking")
        st.dataframe(
            country_scores[
                [
                    "name",
                    "Risk Score",
                    "Risk Band",
                    "model_probability",
                    "rain_24h",
                    "rain_72h",
                    "cloud_cover",
                    "scene_time",
                    "rain_source",
                    "satellite_status",
                ]
            ].rename(
                columns={
                    "name": "Country",
                    "model_probability": "Model Probability",
                    "rain_24h": "Rain 24h (mm)",
                    "rain_72h": "Rain 72h (mm)",
                    "cloud_cover": "Cloud Cover (%)",
                    "scene_time": "Latest Scene UTC",
                    "rain_source": "Rainfall Source",
                    "satellite_status": "Satellite Status",
                }
            ),
            use_container_width=True,
            hide_index=True,
        )
    with situation_right:
        st.markdown(
            f"""
            <div class="story-card">
                <div class="section-eyebrow">Operator Readout</div>
                <div class="section-title">How to interpret this page</div>
                <div class="section-copy">
                    Use the country ranking to identify where environmental flood pressure is highest right now,
                    then switch the region drill-down to inspect subnational patterns. A high score means recent
                    conditions resemble flood-prone signatures in the training data, not that flooding is guaranteed.
                </div>
                <div style="margin-top:0.7rem;">
                    <span class="hazard-pill">High: score >= 0.70</span>
                    <span class="hazard-pill">Medium: score >= 0.40</span>
                    <span class="hazard-pill">Low: score &lt; 0.40</span>
                </div>
            </div>
            <div class="story-card" style="margin-top:1rem;">
                <div class="section-eyebrow">Expansion Path</div>
                <div class="section-title">Wildfire can be added next</div>
                <div class="section-copy">
                    The site is now structured like a natural hazards platform rather than a one-off flood page.
                    The next hazard module can reuse the same continent filters, country drill-down, GIS layers,
                    live map structure, and methodology area.
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

with tabs[1]:
    left_map, right_map = st.columns([1.15, 0.85])
    with left_map:
        st.subheader("Country Flood Risk Map")
        render_country_map(country_map_df)
    with right_map:
        st.subheader(f"{selected_country} Region-Level Risk")
        if region_scores.empty:
            st.warning("ADM1 boundaries or live region observations were not available for this country right now.")
        else:
            region_map_df = load_adm1_regions(selected_country_iso3).head(max_regions).merge(
                region_scores,
                left_on="region",
                right_on="name",
                how="left",
            )
            st.dataframe(
                region_scores[
                    [
                        "name",
                        "Risk Score",
                        "Risk Band",
                        "model_probability",
                        "rain_24h",
                        "rain_72h",
                        "scene_time",
                        "satellite_status",
                        "data_reliability",
                    ]
                ].rename(
                    columns={
                        "name": "Region",
                        "model_probability": "Model Probability",
                        "rain_24h": "Rain 24h (mm)",
                        "rain_72h": "Rain 72h (mm)",
                        "scene_time": "Latest Scene UTC",
                        "satellite_status": "Satellite Status",
                        "data_reliability": "Reliability",
                    }
                ),
                use_container_width=True,
                hide_index=True,
            )
            render_region_map(selected_country_geometry, region_map_df)

with tabs[2]:
    method_left, method_right = st.columns(2)
    with method_left:
        st.markdown(
            f"""
            <div class="story-card">
                <div class="section-eyebrow">Data + Model</div>
                <div class="section-title">What we are doing in this project</div>
                <div class="section-copy">
                    We are building a near real-time natural hazard monitoring website that currently focuses on floods.
                    The model learns from historical flood training samples using B3, B8, NDWI, and engineered spectral
                    derivatives. For live inference, we enrich those signals with recent precipitation and recent
                    Sentinel-2 observations, then rank countries and regions by estimated flood pressure.
                </div>
            </div>
            <div class="story-card" style="margin-top:1rem;">
                <div class="section-eyebrow">Current Accuracy</div>
                <div class="section-title">The most honest accuracy statement</div>
                <div class="section-copy">
                    The hold-out validation accuracy on the sample dataset is <strong>{model_bundle['accuracy'] * 100:.1f}%</strong>,
                    with flood-class precision of <strong>{model_bundle['precision'] * 100:.1f}%</strong> and recall of
                    <strong>{model_bundle['recall'] * 100:.1f}%</strong>. This is the real measured number we currently have.
                    It is credible for the training dataset split, but it is still not the same as externally verified
                    operational flood accuracy across all regions.
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with method_right:
        st.markdown(
            f"""
            <div class="story-card">
                <div class="section-eyebrow">Limits</div>
                <div class="section-title">Why real-world accuracy can differ</div>
                <div class="section-copy">
                    The training file is limited and the live system uses representative sampling rather than full flood
                    extent mapping. Rainfall sources have different spatial resolutions, clouds can affect the latest
                    satellite scene, and there is no independent live ground-truth feedback loop yet. Because of that,
                    the field performance may be lower than the validation number in some countries or seasons.
                </div>
            </div>
            <div class="story-card" style="margin-top:1rem;">
                <div class="section-eyebrow">Next Build Step</div>
                <div class="section-title">How to make this truly stronger</div>
                <div class="section-copy">
                    The best next improvements are time-based validation, event-level flood labels, better hydrology
                    features, richer rainfall datasets, and full spatial sampling instead of a single representative point.
                    When wildfire is added later, we can keep this website shell and introduce a second hazard pipeline
                    with burn risk, vegetation stress, heat, and wind indicators.
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

with st.expander("Technical notes", expanded=False):
    st.write(
        f"""
        - The classifier is retrained from `{TRAINING_DATA_PATH}` on each app start using a held-out validation split.
        - Additional engineered features include `b3_b8_ratio`, `b3_minus_b8`, `ndwi_abs`, and `ndwi_sq`.
        - Live risk scores blend model probability with recent rainfall pressure.
        - Rainfall provider in use: `{rainfall_provider}`. When the selected provider is unavailable, the app falls back automatically.
        - Country polygons come from Natural Earth and region polygons come from geoBoundaries ADM1.
        - Sentinel-2 features are sampled from the latest low-cloud scene found through the Earth Search STAC API.
        """
    )
