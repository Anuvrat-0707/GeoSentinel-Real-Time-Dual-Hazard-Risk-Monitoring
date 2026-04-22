# 🌍 GeoSentinel: Real-Time Dual-Hazard Risk Monitoring

> Near real-time **flood** and **wildfire** risk intelligence platform powered by Sentinel-2 satellite imagery, NASA POWER rainfall data, and machine learning — covering 180+ countries worldwide.

![Platform](https://img.shields.io/badge/Platform-Web-blue)
![Python](https://img.shields.io/badge/Python-3.10-green)
![React](https://img.shields.io/badge/React-19-61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 🚀 What It Does

GeoSentinel monitors environmental hazard risk across every country on Earth in near real-time by combining:

- 🛰️ **Sentinel-2 satellite imagery** — live B3/B8 (flood NDWI) and B4/B8 (wildfire NDVI) reads via AWS Earth Search STAC API
- 🌧️ **Live rainfall** from NASA POWER API (with Open-Meteo fallback) — real 24h and 72h precipitation totals
- 🌡️ **Land Surface Temperature** from Open-Meteo hourly data
- 🤖 **Trained Random Forest ML model** — 22,632 labeled satellite samples, ~99% accuracy for flood detection
- 🗺️ **React dashboard** — risk tables, Leaflet world maps, subnational ADM1 region drilldown

---

## 🖥️ Demo

| Flood Mode (Cyan) | Wildfire Mode (Orange) |
|---|---|
| Live rainfall + Sentinel-2 NDWI | Live LST + NDVI from soil/satellite |
| Random Forest ML scoring | Physics-based dryness × heat scoring |
| NASA POWER precipitation feed | Open-Meteo temperature feed |

---

## 🏗️ Architecture

```
React Frontend (Vite + TypeScript)  ──  Port 5173
            │  HTTP/Axios (120s timeout)
            ▼
FastAPI Backend (Python 3.10)  ──  Port 8001
            │
    ┌───────┴────────┐
    │                │
Flood Engine    Wildfire Engine
(core.py)       (wildfire_core.py)
    │                │
NASA POWER      Open-Meteo (LST + NDVI est.)
Open-Meteo      Sentinel-2 STAC (real NDVI)
Sentinel-2      geoBoundaries API (ADM1)
```

---

## ⚡ Features

### Flood Detection
- ✅ Random Forest Classifier (300 trees, 22,632 training samples)
- ✅ Live Sentinel-2 B3/B8 COG pixel reads
- ✅ NASA POWER + Open-Meteo rainfall (24h + 72h)
- ✅ Risk score = `(model_prob × 0.72 + rainfall × 0.28) × cloud_penalty`
- ✅ 25-worker parallel continent scan (~15–30s for 50 countries)

### Wildfire Detection
- ✅ Physics-based scoring: `dryness × 0.60 + heat × 0.40`
- ✅ Estimated NDVI from soil moisture + ET₀ (fast, ±0.1 accuracy)
- ✅ Sentinel-2 B4/B8 NDVI enrichment in background thread
- ✅ Real ADM1 region boundaries from geoBoundaries API
- ✅ Two-phase response: immediate LST results + background satellite upgrade

### Dashboard
- ✅ Dynamic theme switching (flood = cyan, wildfire = orange)
- ✅ Sortable/filterable risk tables with continent selector
- ✅ Interactive Leaflet world maps with click-to-drilldown
- ✅ Subnational ADM1 region analysis (real state/province boundaries)
- ✅ Live Refresh button clears TTL caches and triggers fresh scan
- ✅ Auto-refetch every 90 seconds via React Query

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, TailwindCSS 4, React Query, Leaflet |
| Backend | Python 3.10, FastAPI, uvicorn |
| ML | scikit-learn RandomForestClassifier |
| Satellite | Sentinel-2 L2A via AWS Earth Search STAC (rasterio COG reads) |
| Rainfall | NASA POWER hourly API + Open-Meteo fallback |
| Temperature | Open-Meteo hourly (LST + soil moisture + ET₀) |
| Geodata | Natural Earth (countries), geoBoundaries (ADM1 regions) |

---

## 📦 Setup & Installation

### Prerequisites
- Python 3.10+
- Node.js 18+

### Backend
```bash
cd AI_Satellite_Environmental_Hazards

# Create virtual environment
python -m venv satellite_ai
satellite_ai\Scripts\activate        # Windows
# source satellite_ai/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Start backend
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend
```bash
cd AI_Satellite_Environmental_Hazards/frontend

# Install dependencies
npm install

# Start frontend
npm run dev
```

### Open in Browser
```
http://localhost:5173
```

---

## 📊 Model Performance

| Metric | Value |
|---|---|
| Accuracy | ~99% |
| Precision | 97.4% |
| Recall | 98.5% |
| Training Samples | 22,632 |
| Continents Covered | 6 |
| Algorithm | Random Forest (300 trees) |

---

## 🔄 Data Refresh Rates

| Data | Refresh Rate | Source |
|---|---|---|
| Flood rainfall | 30 min TTL | NASA POWER → Open-Meteo |
| Flood satellite | 6 hour TTL | Sentinel-2 via AWS STAC |
| Wildfire LST + est. NDVI | 30 min TTL | Open-Meteo |
| Wildfire Sentinel-2 NDVI | 6 hour TTL | Sentinel-2 via AWS STAC |
| Frontend auto-refetch | 90 seconds | React Query |

---

## ⚠️ Disclaimer

This platform is a **decision-support and monitoring system**, not a ground-truth confirmation tool. Model accuracy is measured on training data splits, not independently validated real-world events. Do not use as the sole basis for emergency decisions.

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

*Built with satellite data, machine learning, and a lot of caffeine ☕*
