# Research Paper Writing Prompt for Claude

## Instructions
Write a full academic research paper on the project described below. The paper should be structured as a formal IEEE/ACM-style research paper with all standard sections. Use technical language appropriate for a computer science / remote sensing / environmental informatics audience. The paper should be approximately 6000–8000 words.

---

## Project Title
**FloodSight Atlas: A Near Real-Time Multi-Hazard Environmental Intelligence Platform Using Satellite Imagery, Machine Learning, and Live Weather APIs**

---

## Paper Structure Required

1. **Abstract** (250 words) — summarize the problem, approach, key contributions, and results
2. **Introduction** — motivation, problem statement, research gap, contributions
3. **Related Work** — existing flood/wildfire detection systems, satellite-based risk platforms, ML in environmental monitoring
4. **System Architecture** — full technical architecture, component diagram description, data flow
5. **Flood Detection Module** — ML model, training data, feature engineering, risk scoring formula
6. **Wildfire Detection Module** — physics-based approach, LST, NDVI estimation, Sentinel-2 enrichment
7. **Backend Engineering** — FastAPI design, lazy initialization, parallel scanning, TTL caching, timeout handling
8. **Frontend Dashboard** — React architecture, real-time data fetching, Leaflet maps, ADM1 drilldown
9. **Evaluation & Results** — model accuracy, response times, data coverage, limitations
10. **Discussion** — real-world applicability, comparison with existing tools, future work
11. **Conclusion**
12. **References** — cite real relevant papers on Random Forest, NDVI, Sentinel-2, flood detection, wildfire risk

---

## Full Technical Details to Include

### System Overview
- Dual-hazard platform: flood risk + wildfire risk
- Covers every country on Earth across 6 continents (Africa, Asia, Europe, North America, South America, Oceania)
- Near real-time: data refreshes every 30 minutes (rainfall/LST) and 6 hours (satellite)
- Frontend auto-refetches every 90 seconds via React Query
- Backend: FastAPI on port 8001, Frontend: React/Vite on port 5173

### Architecture
```
React Frontend (Vite + TypeScript + TailwindCSS 4)
        │  HTTP/Axios (120s timeout)
        ▼
FastAPI Backend (Python 3.10)
        │
   ┌────┴────┐
Flood      Wildfire
Engine     Engine
(core.py)  (wildfire_core.py)
   │              │
NASA POWER    Open-Meteo
Open-Meteo    Sentinel-2 STAC
Sentinel-2    geoBoundaries API
geoBoundaries
```

---

### Flood Detection Module (core.py)

#### Machine Learning Model
- Algorithm: Random Forest Classifier
- Hyperparameters: 300 trees, max_depth=14, min_samples_leaf=4, class_weight="balanced_subsample", n_jobs=-1
- Training samples: 22,632 labeled satellite observations
- Data sources: 9 regional CSV files covering Africa, Asia, Europe, North America, South America, Oceania, Australia East, Australia West
- Train/test split: 80/20 stratified
- Performance: ~99% accuracy, 97.4% precision, 98.5% recall on held-out test set

#### Feature Engineering
Raw Sentinel-2 bands B3 (Green) and B8 (NIR) are used to compute:
- `NDWI = (B3 - B8) / (B3 + B8)` — Normalized Difference Water Index
- `b3_b8_ratio = B3 / B8`
- `b3_minus_b8 = B3 - B8`
- `ndwi_abs = |NDWI|`
- `ndwi_sq = NDWI²`

Final feature vector: `[B3, B8, NDWI, b3_b8_ratio, b3_minus_b8, ndwi_abs, ndwi_sq]`

#### Live Data Pipeline
1. **Sentinel-2 L2A** via AWS Earth Search STAC API (`earth-search.aws.element84.com/v1/search`)
   - Searches last 10 days of scenes
   - Cloud cover filter: < 35%
   - Reads B3 (green) and B8 (nir) COG pixel values via rasterio with 3×3 window sampling
   - Cache key: `sat:{lat}:{lon}`, TTL: 6 hours
2. **NASA POWER** hourly precipitation API (primary rainfall source)
   - 72-hour window, `PRECTOTCORR` parameter
   - Falls back to Open-Meteo automatically on failure
3. **Open-Meteo** hourly precipitation (fallback)
   - `past_days=2, forecast_days=1`
   - Cache TTL: 30 minutes

#### Risk Scoring Formula
```
rainfall_signal = clip(rain_24h/60 × 0.55 + rain_72h/140 × 0.45, 0, 1)
cloud_penalty   = 1 − clip(cloud_cover/100, 0, 0.35)
risk_score      = clip((model_prob × 0.72 + rainfall_signal × 0.28) × cloud_penalty, 0, 1)
```
- Risk bands: High ≥ 0.70 | Medium ≥ 0.40 | Low < 0.40
- Safe median fallback: if any API times out, training set feature medians are used

#### Parallel Scanning
- 25-worker `ThreadPoolExecutor`
- Per-country timeout: 45 seconds
- Entire continent (~50 countries) scanned in 15–45 seconds

---

### Wildfire Detection Module (wildfire_core.py)

#### Approach
Physics-based risk scoring (no ML model) using two live signals:

**Signal 1 — Land Surface Temperature (LST)**
- Source: Open-Meteo hourly `temperature_2m` + `soil_temperature_0cm`
- Last 24h mean and max computed
- Single API call per location, 30-min TTL cache

**Signal 2 — NDVI (Vegetation Dryness Index)**
Two-phase approach:
- **Phase 1 (Estimated NDVI)** — derived from Open-Meteo `soil_moisture_0_to_1cm` + `et0_fao_evapotranspiration`:
  ```
  sm_norm  = clip((soil_moisture - 0.05) / 0.30, 0, 1)
  stress   = clip(et0 / 0.5, 0, 1) × (1 - sm_norm)
  ndvi_est = clip(0.75 - stress × 0.65, 0.10, 0.75)
  ```
  Accuracy: ±0.1 vs true NDVI. Available immediately, same API call as LST.

- **Phase 2 (Sentinel-2 NDVI)** — background daemon thread:
  - Searches Sentinel-2 L2A scenes (last 15 days, cloud < 60%)
  - Reads B4 (red) and B8 (NIR) COG pixel values
  - `NDVI = (B8 - B4) / (B8 + B4)`
  - Upgrades estimated NDVI to satellite-measured values
  - Cache TTL: 6 hours, sentinel value -999 for failed lookups

#### Risk Scoring Formula
```
dryness    = clip(1 − NDVI, 0, 1)
heat       = clip((LST − 10) / 50, 0, 1)
risk_score = clip(dryness × 0.60 + heat × 0.40, 0, 1)
```

#### Risk Band Thresholds
- High: NDVI < 0.35 AND LST > 38°C
- Medium: NDVI < 0.55 AND LST > 30°C
- Low: all other conditions

#### Two-Phase Response Strategy
- Phase 1 returns immediately (~10–20s): LST + estimated NDVI for all regions
- Phase 2 runs in background daemon thread: Sentinel-2 NDVI enrichment
- Frontend auto-refetches every 90s to pick up enriched values
- `wf_ndvi_enriched_for` cache key tracks enrichment completion per continent

#### ADM1 Region Scanning
- Real administrative boundaries from **geoBoundaries API** (`geoboundaries.org/api/current/gbOpen/{iso3}/ADM1/`)
- `lru_cache(maxsize=128)` per country to avoid re-downloading
- Region centroid used for LST/NDVI fetch
- Region bounding box used for Sentinel-2 scene search (more reliable than point bbox)
- Up to 15 regions per country by default

---

### Backend Engineering (main.py)

#### FastAPI Design
- Lazy initialization: model training + geodata loading on first request (server starts in <1 second)
- CORS enabled for all origins (development mode)
- Background tasks via `threading.Thread(daemon=True)` for NDVI enrichment

#### API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server + model status |
| GET | `/api/scan` | Flood scan summary stats |
| GET | `/api/countries` | Country-level flood risk by continent |
| GET | `/api/regions` | ADM1 flood risk for a country |
| POST | `/api/refresh` | Clear TTL caches, trigger background rescan |
| GET | `/api/wildfire/scan` | Wildfire scan summary stats |
| GET | `/api/wildfire/countries` | Country-level wildfire risk by continent |
| GET | `/api/wildfire/regions` | ADM1 wildfire risk for a country |
| POST | `/api/wildfire/refresh` | Clear wildfire caches, trigger rescan |

#### Caching Architecture
- In-memory dictionary TTL cache: `{key: (value, expiry_timestamp)}`
- Separate caches: `_RAINFALL_CACHE`, `_SATELLITE_CACHE`, `_WF_LST_CACHE`, `_WF_NDVI_CACHE`
- Cache invalidation: manual via `/refresh` endpoints or TTL expiry

#### Timeout Handling
- Per-country timeout: 45s in `build_country_dataset`
- `as_completed()` with manual deadline (110s for country NDVI, 90s for region NDVI)
- Stragglers cancelled via `future.cancel()`
- Never crashes — always returns whatever completed

#### Geodata
- Country boundaries: Natural Earth 110m GeoJSON, cached locally as `world_boundaries.geojson`
- ADM1 regions: geoBoundaries API, `lru_cache` per iso3 code
- Coordinate system: EPSG:4326 (WGS84)
- Continent classification: 6 supported continents

---

### Frontend Architecture

#### Tech Stack
- React 19, TypeScript, Vite 8, TailwindCSS 4
- React Query (`@tanstack/react-query`) for data fetching and caching
- Leaflet.js for interactive maps
- Axios with 120s timeout

#### Key Components
- **HeroSection**: Dynamic theme switching — cyan (flood) vs orange/red (wildfire). Title, description, stat pills, background gradients all change on hazard toggle.
- **HazardSelector**: Toggle between Flood and Wildfire modes
- **Situation Room tab**: Summary cards + sortable/filterable risk table
- **Geospatial Intel tab**: Leaflet world map + subnational drilldown panel side by side
- **Methodology tab**: Hazard-specific explanation of model, formula, data sources

#### Flood Components
- `ScanSummaryCards`: countries scanned, high/medium/low counts, satellite coverage %, avg risk, top country
- `RiskTable`: sortable by risk score/rainfall/cloud cover, continent filter, search, click-to-drilldown
- `RiskMap`: Leaflet world map, circle markers sized/colored by risk score
- `RegionDrilldown`: ADM1 region map + table with flood risk per region

#### Wildfire Components
- `WildfireSummaryCards`: countries scanned, high/medium/low counts, avg fire pressure, top country
- `WildfireTable`: sortable by risk score/NDVI/LST/cloud cover, continent filter, search
- `WildfireMap`: Leaflet world map with orange→red fire risk color scale
- `WildfireRegionDrilldown`: Real ADM1 regions, Leaflet map + table showing NDVI (~ estimated, ● Sentinel-2), LST, risk band

#### Data Fetching Strategy
- React Query with stale-while-revalidate
- Wildfire countries: staleTime=1min, refetchInterval=90s
- Flood scan status: staleTime=2min, refetchInterval=5min
- Wildfire regions: staleTime=2min, refetchInterval=90s (picks up background NDVI enrichment)
- Mock data fallback for flood when backend unreachable

---

### Real-Time Data Refresh Rates

| Data Type | TTL / Refresh | Source |
|-----------|--------------|--------|
| Flood rainfall | 30 min | NASA POWER → Open-Meteo |
| Flood satellite (B3/B8) | 6 hours | Sentinel-2 via AWS STAC |
| Wildfire LST + est. NDVI | 30 min | Open-Meteo |
| Wildfire Sentinel-2 NDVI | 6 hours | Sentinel-2 via AWS STAC |
| Frontend auto-refetch | 90 seconds | React Query |
| Manual refresh | On demand | Clears all TTL caches |

---

### Key Technical Challenges Solved

1. **Cache key collision**: `fetch_satellite_features` originally used `wkt_geometry[:80]` as cache key — large country polygons share identical WKT prefixes. Fixed to use `sat:{lat}:{lon}` centroid-based key.

2. **Continent scan timeout**: Synchronous COG reads blocked entire continent scans. Fixed with per-country 45s timeout using `future.result(timeout=45)` and graceful skip.

3. **NDVI enrichment race condition**: Background thread set `wf_current_continent_cached` immediately after LST-only scan, so next request returned stale data and never re-triggered enrichment. Fixed with separate `wf_ndvi_enriched_for` flag set only after enrichment completes.

4. **`as_completed()` crash**: Used `timeout=120` parameter which raises `TimeoutError` as exception when deadline passes, crashing the enrichment thread. Fixed with `timeout=None` + manual deadline check + `future.cancel()`.

5. **Async event loop**: `asyncio.get_event_loop()` deprecated in Python 3.10+ inside async functions. Fixed to `asyncio.get_running_loop()`.

6. **Map initialization race**: Leaflet map initialized before DOM element existed (during loading skeleton). Fixed by always mounting the map div and using `mapInitialized` ref guard.

---

### Evaluation Metrics

#### Flood Model
- Accuracy: ~99% (held-out test set)
- Precision: 97.4%
- Recall: 98.5%
- Training samples: 22,632 across 9 global regions

#### System Performance
- First load (cold cache): 15–45 seconds per continent
- Subsequent loads (warm cache): <1 second
- Wildfire region first load: 10–20 seconds (LST + estimated NDVI)
- Sentinel-2 NDVI enrichment: 60–120 seconds (background)
- Server startup: <1 second (lazy initialization)

#### Coverage
- Countries: ~180+ across 6 continents
- ADM1 regions: up to 15 per country (geoBoundaries)
- Satellite coverage: dependent on Sentinel-2 revisit cycle (~5 days) and cloud cover

---

### Limitations
1. Estimated NDVI (±0.1 accuracy) used when Sentinel-2 unavailable
2. LST from 2m air temperature proxy, not true radiometric land surface temperature
3. No wind speed, fuel moisture, or topography in wildfire model
4. Flood model validated on training dataset split, not independent real-world events
5. Representative centroid sampling, not full spatial extent analysis
6. No historical time-series — only current snapshot
7. In-memory cache lost on server restart

### Future Work
1. Persistent disk cache (SQLite/Redis) to eliminate cold-start delay
2. Wildfire ML model trained on labeled fire occurrence data (NASA FIRMS)
3. Wind speed integration for wildfire spread modeling
4. Historical trend analysis and time-series visualization
5. Push notifications for high-risk threshold breaches
6. Docker containerization and CI/CD pipeline
7. Choropleth map replacing circle markers for better spatial representation

---

## Tone & Style Notes
- Write in formal academic English
- Use passive voice where appropriate for methodology sections
- Include equations formatted in LaTeX notation where relevant
- Cite at least 20 real references (IEEE format)
- Suggested real references to include:
  - Breiman (2001) Random Forests
  - Tucker (1979) Red and photographic infrared linear combinations for monitoring vegetation (NDVI origin)
  - McFeeters (1996) The use of NDWI in the delineation of open water features (NDWI origin)
  - Drusch et al. (2012) Sentinel-2: ESA's Optical High-Resolution Mission
  - Papers on flood detection using ML and satellite imagery
  - Papers on wildfire risk assessment using remote sensing
  - FastAPI / React papers or technical reports if available
  - NASA POWER dataset paper
  - geoBoundaries dataset paper
