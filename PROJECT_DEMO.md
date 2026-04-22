# FloodSight Atlas — Complete Project Reference

**AI-Powered Near Real-Time Flood Risk Intelligence Platform**

---

## What This Project Does

FloodSight Atlas monitors flood risk across every country on Earth in near real-time by combining:

- **Sentinel-2 satellite imagery** — live spectral band reads (B3 Green, B8 NIR) via AWS Earth Search STAC API to compute NDWI (Normalized Difference Water Index)
- **Live rainfall** from NASA POWER API (with Open-Meteo fallback) — real 24h and 72h precipitation totals per country centroid
- **Trained Random Forest ML model** — 22,632 labeled satellite samples across all continents, 99% accuracy, 97.4% precision, 98.5% recall
- **React dashboard** — risk table, Leaflet world map, subnational ADM1 drill-down, live refresh

---

## Architecture

```
React Frontend (Vite) — Port 5173
        |  HTTP Axios (120s timeout)
        v
FastAPI Backend — Port 8001
  GET  /api/health     server + model status
  GET  /api/scan       summary stats for current scan
  GET  /api/countries  country risk scores by continent
  GET  /api/regions    subnational ADM1 risk scores
  POST /api/refresh    clears TTL cache, rescans live
        |
   NASA POWER  /  Open-Meteo  /  AWS Earth Search (Sentinel-2)
```

---

## The AI Model

- Algorithm: Random Forest Classifier (300 trees, max depth 14, balanced_subsample)
- Training Data: 22,632 samples merged from 9 regional CSVs (Africa, Asia, Europe, North America, South America, Oceania)
- Features: B3, B8, NDWI, b3_b8_ratio, b3_minus_b8, ndwi_abs, ndwi_sq
- Performance: 99% accuracy | 97.4% precision | 98.5% recall
- Risk Score Formula:
  - rainfall_signal = clip(rain_24h/60 x 0.55 + rain_72h/140 x 0.45, 0, 1)
  - cloud_penalty   = 1 - clip(cloud_cover/100, 0, 0.35)
  - risk_score      = clip((model_prob x 0.72 + rainfall_signal x 0.28) x cloud_penalty, 0, 1)

---

## Near Real-Time Data Pipeline

| Source         | Refresh Rate | Notes                                      |
|----------------|--------------|--------------------------------------------|
| NASA POWER     | 30 min TTL   | Falls back to Open-Meteo automatically     |
| Sentinel-2     | 6 hour TTL   | Searches last 10 days, cloud cover < 35%   |
| Country scan   | On demand    | 25-worker parallel ThreadPoolExecutor      |
| Frontend       | Every 10 min | React Query stale-while-revalidate         |

---

## How to Run

### Start Backend
```bash
cd AI_Satellite_Environmental_Hazards
satellite_ai\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8001 --reload
```

### Start Frontend
```bash
cd AI_Satellite_Environmental_Hazards/frontend
npm run dev
```

### Open in Browser
```
http://localhost:5173
```

---

## Tech Stack

| Layer     | Technology                                                    |
|-----------|---------------------------------------------------------------|
| Frontend  | React 19, TypeScript, Vite, TailwindCSS 4, React Query, Leaflet |
| Backend   | Python 3.12, FastAPI, uvicorn                                 |
| ML        | scikit-learn RandomForestClassifier                           |
| Satellite | Sentinel-2 L2A via AWS Earth Search STAC (rasterio COG reads) |
| Rainfall  | NASA POWER hourly API + Open-Meteo fallback                   |
| Geodata   | Natural Earth (countries), geoBoundaries (ADM1 regions)       |

---

## Demo Flow for Presentation

1. Situation Room tab — live country risk table, sort by score/rainfall/cloud. Switch continents.
2. Geospatial Intel tab — Leaflet world map, color-coded circles. Click a country to drill into ADM1 regions.
3. Live Refresh button (top right) — clears TTL caches, triggers fresh satellite + rainfall scan.
4. Methodology tab — explains the model, data sources, and risk formula.

---
