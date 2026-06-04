# GeoSentinel — Resume Handoff Document

**Paste this into ChatGPT and say: "Write 3-5 strong resume bullet points for this project, suitable for a software engineering / data science / ML resume"**

---

## Project Title
**GeoSentinel: Real-Time Dual-Hazard Environmental Risk Monitoring Platform**

## GitHub
https://github.com/Anuvrat-0707/GeoSentinel-Real-Time-Dual-Hazard-Risk-Monitoring

---

## One-Line Summary
Built a full-stack near real-time web platform that monitors flood and wildfire risk across 180+ countries using Sentinel-2 satellite imagery, NASA POWER rainfall data, and a trained Random Forest ML model — with an interactive React dashboard featuring live maps and subnational ADM1 region drilldown.

---

## What I Built (Complete Feature List)

### Machine Learning
- Trained a **Random Forest Classifier** (300 trees, max_depth=14) on **22,632 labeled satellite observations** across 9 global regions
- Achieved **~99% accuracy, 97.4% precision, 98.5% recall** on held-out test set
- Feature engineering: computed NDWI, B3/B8 ratio, spectral difference features from raw Sentinel-2 bands
- Implemented a blended risk scoring formula combining ML probability (72%), live rainfall signal (28%), and cloud cover penalty

### Satellite & Remote Sensing
- Integrated **Sentinel-2 L2A** satellite imagery via AWS Earth Search STAC API
- Performed live **COG (Cloud-Optimized GeoTIFF) pixel reads** using rasterio and pyproj for coordinate transformation
- Computed **NDWI** (flood) and **NDVI** (wildfire) from raw B3/B8 and B4/B8 spectral bands
- Implemented estimated NDVI from Open-Meteo soil moisture + ET₀ as a fast proxy (±0.1 accuracy)

### Backend Engineering (Python / FastAPI)
- Built a **FastAPI REST API** with 9 endpoints covering flood and wildfire data
- Implemented **lazy initialization** — server starts in <1 second, AI model loads on first request
- Built a **25-worker parallel ThreadPoolExecutor** scanning entire continents in 15–30 seconds
- Designed an **in-memory TTL cache** (30-min rainfall, 6-hour satellite) with proper key design to avoid collisions
- Implemented **two-phase async response**: returns fast LST data immediately, enriches with Sentinel-2 NDVI in background daemon thread
- Handled graceful timeout with manual deadline + `future.cancel()` to prevent thread crashes
- Fixed `asyncio.get_running_loop()` for Python 3.10+ async compatibility

### Data Engineering
- Integrated **NASA POWER** hourly precipitation API with automatic **Open-Meteo fallback**
- Fetched real **ADM1 subnational boundaries** from geoBoundaries API with `lru_cache` per country
- Loaded and merged **Natural Earth** country GeoJSON with continent classification
- Processed 9 regional training CSVs into a unified 22,632-sample global dataset

### Frontend Engineering (React / TypeScript)
- Built a **React 19 + TypeScript + Vite** dashboard with TailwindCSS 4
- Implemented **React Query** with stale-while-revalidate, 20-second auto-refetch, and retry logic
- Built two **Leaflet.js** interactive world maps with click-to-drilldown functionality
- Implemented **dynamic theme switching** — full UI color scheme, title, description, and stat pills change between flood (cyan) and wildfire (orange) modes
- Built sortable/filterable risk tables with continent selector and search
- Implemented subnational **ADM1 region drilldown** with Leaflet map + data table showing NDVI, LST, risk band per region
- Added mock data fallback so dashboard always shows data even when backend is scanning

---

## Technologies Used

**Languages:** Python 3.10, TypeScript, JavaScript

**ML / Data Science:** scikit-learn (RandomForestClassifier), pandas, numpy, rasterio, pyproj, geopandas

**Backend:** FastAPI, uvicorn, asyncio, ThreadPoolExecutor, requests, shapely

**Frontend:** React 19, TypeScript, Vite, TailwindCSS 4, React Query, Leaflet.js, Axios

**APIs / Data Sources:** Sentinel-2 L2A (AWS Earth Search STAC), NASA POWER, Open-Meteo, geoBoundaries, Natural Earth

**Tools:** Git, GitHub, Python virtual environments, npm

---

## Scale & Impact Numbers (Use These in Resume)
- **22,632** labeled training samples across 9 global regions
- **~99%** model accuracy, 97.4% precision, 98.5% recall
- **180+** countries monitored across 6 continents
- **25 parallel workers** scanning a continent in 15–30 seconds
- **2 hazard types** (flood + wildfire) in one unified platform
- **6-hour** satellite data TTL, **30-minute** weather data TTL
- **Real-time** data from 4 live APIs (NASA, Open-Meteo, AWS Sentinel-2, geoBoundaries)

---

## Hard Problems Solved (Great for Interviews)

1. **Cache key collision** — Large country polygons shared identical WKT string prefixes, causing cache misses. Fixed by switching to GPS centroid coordinates as cache keys.

2. **Continent scan timeout** — Synchronous Sentinel-2 COG reads blocked the entire API response. Fixed with per-country 45-second timeout using `future.result(timeout=45)` and graceful skip.

3. **Background thread crash** — Python's `as_completed(timeout=N)` raises `TimeoutError` as an exception (not a stop signal), crashing the enrichment thread silently. Fixed with `timeout=None` + manual deadline + `future.cancel()`.

4. **Async event loop deprecation** — `asyncio.get_event_loop()` deprecated in Python 3.10+ inside async functions. Fixed to `asyncio.get_running_loop()`.

5. **Map initialization race condition** — Leaflet map tried to initialize before its DOM container existed (during loading skeleton). Fixed by always mounting the map div and using a `mapInitialized` ref guard.

---

## Architecture (One Paragraph for Resume Summary)

GeoSentinel is a full-stack environmental intelligence platform with a FastAPI Python backend and React TypeScript frontend. The backend uses a trained Random Forest model for flood risk scoring and a physics-based formula for wildfire risk, both powered by live Sentinel-2 satellite imagery (via AWS Earth Search STAC), NASA POWER rainfall data, and Open-Meteo temperature/soil moisture feeds. A 25-worker parallel executor scans entire continents in under 30 seconds, with TTL-based in-memory caching for performance. The React frontend uses React Query for real-time data fetching with 20-second auto-refresh, Leaflet.js for interactive world maps, and supports subnational ADM1 region drilldown using real geoBoundaries data.

---

## Suggested Resume Bullet Points (Ask ChatGPT to Refine These)

- Built a near real-time dual-hazard risk monitoring platform covering 180+ countries using Sentinel-2 satellite imagery, NASA POWER rainfall API, and a Random Forest ML model achieving 99% accuracy on 22,632 training samples
- Engineered a FastAPI backend with 25-worker parallel continent scanning (15–30s per continent), TTL-based in-memory caching, and two-phase async response pattern for non-blocking satellite data enrichment
- Implemented live Sentinel-2 COG pixel reads via rasterio for NDWI/NDVI computation, with automatic Open-Meteo fallback and graceful timeout handling across all external API calls
- Built a React 19 + TypeScript dashboard with Leaflet.js world maps, subnational ADM1 region drilldown, dynamic hazard theme switching, and React Query auto-refresh for near real-time updates
- Resolved 5 production-level bugs including cache key collisions, async event loop deprecation, background thread crash from Python's as_completed timeout behavior, and Leaflet DOM race conditions

---

## What to Tell ChatGPT

Paste this document and say one of:
- *"Write 4 strong resume bullet points for this project for a software engineering resume"*
- *"Write a project description for my resume for this project"*
- *"Help me explain this project in a job interview"*
- *"What are the most impressive technical aspects of this project I should highlight?"*
- *"Write a LinkedIn project description for this"*
- *"What skills does this project demonstrate?"*
