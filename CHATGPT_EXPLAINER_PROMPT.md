# ChatGPT Prompt — Explain My Project

Paste this entire document into ChatGPT and say: **"Please explain this project to me in detail"**

---

## Project Name
**GeoSentinel: Real-Time Dual-Hazard Risk Monitoring**
(Also called FloodSight Atlas internally)

---

## What This Project Does

This is a full-stack web application that monitors **flood risk** and **wildfire risk** across every country on Earth in near real-time. It uses satellite imagery, live weather data, and machine learning to calculate risk scores for countries and their internal regions (states/provinces), and displays everything on an interactive dashboard.

Think of it like a live weather app, but instead of showing rain forecasts, it shows:
- Which countries are at high risk of flooding right now
- Which countries have dry, hot conditions that could cause wildfires
- Drill down into specific states/provinces within any country

---

## Tech Stack

| Part | Technology |
|------|-----------|
| Frontend (website) | React 19, TypeScript, Vite, TailwindCSS, Leaflet maps |
| Backend (server) | Python 3.10, FastAPI |
| Machine Learning | scikit-learn Random Forest |
| Satellite Data | Sentinel-2 via AWS Earth Search |
| Weather Data | NASA POWER API, Open-Meteo API |
| Region Boundaries | geoBoundaries API, Natural Earth |

---

## How It Works — Flood Detection

### The AI Model
- Uses a **Random Forest Classifier** (a type of machine learning model made of 300 decision trees)
- Trained on **22,632 labeled satellite observations** from 9 regions worldwide
- Achieves ~99% accuracy on test data

### What Data It Uses
1. **Sentinel-2 satellite** reads two light bands from space:
   - B3 (Green light) and B8 (Near-Infrared light)
   - From these, it calculates **NDWI** (Normalized Difference Water Index) = (B3 - B8) / (B3 + B8)
   - High NDWI = more water on the ground = flood risk

2. **Rainfall data** from NASA POWER satellite:
   - How much rain fell in the last 24 hours
   - How much rain fell in the last 72 hours
   - Falls back to Open-Meteo if NASA is slow

### Risk Score Formula
```
rainfall_signal = (rain_24h/60 × 0.55) + (rain_72h/140 × 0.45)
cloud_penalty   = 1 - (cloud_cover/100 × 0.35)
risk_score      = (ML_model_probability × 0.72 + rainfall × 0.28) × cloud_penalty
```
- Score 0.70+ = High Risk (red)
- Score 0.40–0.70 = Medium Risk (amber)
- Score below 0.40 = Low Risk (green)

---

## How It Works — Wildfire Detection

### No ML Model — Physics-Based Formula
Wildfire uses a direct formula instead of a trained model:

### What Data It Uses
1. **Land Surface Temperature (LST)** from Open-Meteo:
   - Hourly soil temperature and air temperature
   - Last 24 hours mean and maximum

2. **NDVI** (Normalized Difference Vegetation Index) — measures how dry/green vegetation is:
   - **Estimated NDVI** (fast): Calculated from soil moisture + evapotranspiration data from Open-Meteo
     - Formula: `ndvi_est = 0.75 - stress × 0.65` where stress = dryness × heat
     - Accuracy: ±0.1 (good enough for risk assessment)
   - **Real Sentinel-2 NDVI** (slow, background): Reads B4 (Red) and B8 (NIR) bands from satellite
     - Formula: `NDVI = (B8 - B4) / (B8 + B4)`
     - Low NDVI = dry/dead vegetation = fire risk

### Risk Score Formula
```
dryness    = 1 - NDVI          (0 = lush green, 1 = completely dry)
heat       = (LST - 10) / 50   (normalized temperature)
risk_score = dryness × 0.60 + heat × 0.40
```

### Risk Thresholds
- **High**: NDVI < 0.35 AND temperature > 38°C
- **Medium**: NDVI < 0.55 AND temperature > 30°C
- **Low**: Everything else

---

## How the Backend Works

### Server Architecture
- **FastAPI** Python server running on port 8001
- **Lazy loading**: Server starts in <1 second. The AI model only loads when the first request comes in
- **Parallel scanning**: Uses 25 workers running simultaneously to scan all countries in a continent at once (~15-30 seconds for 50 countries)

### Caching System
- All data is cached in memory with expiry times:
  - Rainfall data: 30 minutes
  - Satellite data: 6 hours
  - Temperature data: 30 minutes
- This means the second request for the same country is instant

### Two-Phase Wildfire Response
1. **Phase 1** (immediate): Returns LST + estimated NDVI right away
2. **Phase 2** (background): Fetches real Sentinel-2 NDVI in a background thread
3. Frontend auto-refetches every 20 seconds to pick up the upgraded data

### API Endpoints
```
GET  /api/countries          → flood risk for all countries in a continent
GET  /api/regions            → flood risk for states/provinces of one country
GET  /api/scan               → summary stats (how many high/medium/low)
POST /api/refresh            → force fresh data scan
GET  /api/wildfire/countries → wildfire risk for all countries
GET  /api/wildfire/regions   → wildfire risk for states/provinces
GET  /api/wildfire/scan      → wildfire summary stats
POST /api/wildfire/refresh   → force fresh wildfire scan
```

---

## How the Frontend Works

### Dashboard Layout
The website has 3 tabs:
1. **Situation Room** — Summary cards + sortable table of all countries
2. **Geospatial Intel** — World map + region drilldown side by side
3. **Methodology** — Explains how the system works

### Hazard Toggle
- Switch between **Flood mode** (cyan/blue theme) and **Wildfire mode** (orange/red theme)
- Everything changes: colors, title, description, data, formulas shown

### The Map
- Built with **Leaflet.js** (open-source mapping library)
- Each country shown as a colored circle — size and color = risk level
- Click any country → right panel shows that country's states/provinces with individual risk scores

### Data Fetching
- Uses **React Query** library
- Auto-refetches every 20 seconds (wildfire) or 5 minutes (flood scan)
- Shows mock/sample data instantly if backend is still loading

---

## The Data Flow (End to End)

```
User opens website
       ↓
React frontend requests /api/wildfire/countries?continent=Asia
       ↓
FastAPI backend checks cache → empty on first load
       ↓
Starts background thread to scan all Asian countries
       ↓
Returns empty [] immediately (or mock data from frontend)
       ↓
Background thread: for each country simultaneously (25 workers):
  1. Calls Open-Meteo API → gets temperature + soil moisture
  2. Calculates estimated NDVI from soil data
  3. Computes risk score
  4. Stores in memory cache
       ↓
~20 seconds later: cache populated with 46 countries
       ↓
Frontend auto-refetches → gets real data → table fills in
       ↓
Another background thread: fetches Sentinel-2 satellite NDVI
       ↓
~2 minutes later: NDVI values upgraded to satellite measurements
       ↓
Frontend refetches again → NDVI column updates
```

---

## Real-Time Data Sources

| Source | What It Provides | How Fresh |
|--------|-----------------|-----------|
| NASA POWER | Hourly rainfall (72h window) | 30 min cache |
| Open-Meteo | Temperature, soil moisture, ET₀ | 30 min cache |
| Sentinel-2 (AWS) | Satellite B3/B8 for flood NDWI | 6 hour cache |
| Sentinel-2 (AWS) | Satellite B4/B8 for wildfire NDVI | 6 hour cache |
| geoBoundaries | State/province boundary shapes | Cached per country |
| Natural Earth | Country boundary shapes | Loaded once at startup |

---

## Key Technical Challenges Solved

1. **Server timeout**: Scanning 50 countries takes 30+ seconds. Fixed by running all countries in parallel with 25 workers, and returning cached data instantly on repeat requests.

2. **Cache collision bug**: Two different countries had the same cache key because the key was based on the first 80 characters of their geographic shape description (which were identical for large countries). Fixed by using GPS coordinates as the cache key instead.

3. **Background thread crash**: The enrichment thread was crashing silently because Python's `as_completed(timeout=120)` throws an exception when time runs out instead of just stopping. Fixed by using a manual deadline check.

4. **Map not showing**: The interactive map was trying to initialize before its HTML container existed on the page. Fixed by always keeping the map container in the page and using a flag to prevent double-initialization.

5. **Empty table bug**: The frontend was filtering countries by continent name, but the backend was returning continent as an empty string for some countries. Fixed by removing the frontend filter and letting the backend handle continent filtering.

---

## Project Structure

```
AI_Satellite_Environmental_Hazards/
├── backend/
│   ├── main.py          ← FastAPI server, all API endpoints
│   ├── core.py          ← Flood detection: ML model, satellite reads, rainfall
│   └── wildfire_core.py ← Wildfire detection: LST, NDVI, risk scoring
├── frontend/
│   └── src/
│       ├── pages/Home.tsx              ← Main page layout
│       ├── components/
│       │   ├── HeroSection.tsx         ← Top banner, switches theme
│       │   ├── WildfireTable.tsx       ← Country risk table
│       │   ├── WildfireMap.tsx         ← Leaflet world map
│       │   └── WildfireRegionDrilldown.tsx ← State/province detail
│       ├── api/
│       │   ├── endpoints.ts            ← Flood API calls
│       │   └── wildfireEndpoints.ts    ← Wildfire API calls + mock data
│       └── hooks/
│           ├── useWildfireCountries.ts ← Auto-fetching wildfire data
│           └── useWildfireRegions.ts   ← Auto-fetching region data
├── notebooks/                          ← Training data CSVs (22,632 samples)
└── satellite_ai/                       ← Python virtual environment
```

---

## How to Run It

```bash
# Terminal 1 — Backend
cd AI_Satellite_Environmental_Hazards
satellite_ai\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8001

# Terminal 2 — Frontend
cd AI_Satellite_Environmental_Hazards/frontend
npm run dev

# Open browser
http://localhost:5173
```

---

## What Makes This Project Impressive

1. **Real satellite data** — not simulated. Actual Sentinel-2 satellite imagery from AWS
2. **Real weather APIs** — NASA POWER is the same data source used by climate researchers
3. **Trained ML model** — 22,632 real labeled samples, 99% accuracy
4. **Global coverage** — every country on Earth, 6 continents
5. **Subnational detail** — drill into actual states/provinces with real boundaries
6. **Dual hazard** — both flood AND wildfire in one platform
7. **Near real-time** — data refreshes every 30 minutes automatically
8. **Production-quality code** — proper caching, error handling, parallel processing, fallbacks

---

## Limitations (Be Honest About These)

1. Wildfire NDVI is estimated (±0.1 accuracy) when satellite data is unavailable
2. Temperature proxy used instead of true radiometric land surface temperature
3. Flood model validated on training data split, not real-world flood events
4. No wind speed or topography in wildfire model
5. In-memory cache — data resets when server restarts
6. Some countries time out during satellite reads and use fallback median values

---

*Ask ChatGPT: "Explain each part of this project to me", "What is NDVI?", "How does the Random Forest model work?", "What is the difference between flood and wildfire detection here?", "What are the APIs used?", "How does caching work in this project?"*
