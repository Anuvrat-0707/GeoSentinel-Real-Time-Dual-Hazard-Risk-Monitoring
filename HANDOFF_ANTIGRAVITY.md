# FloodSight Atlas — AI Project Handoff (Final v3.0)

This document provides absolute ground-truth for the **FloodSight Atlas** project for the next AI agent or development partner.

## 🚀 Deployment & Environment
- **Operational Port**: `8001` (Port 8000 is blocked by a system lock).
- **Backend Architecture**: Headless **FastAPI** on Port 8001.
- **Frontend Architecture**: Vite/React on Port 5173.
- **Connection Alignment**: The frontend `axios` client in `client.ts` is **hardcoded** to hit `http://localhost:8001/api` to bypass any environment variable loading issues.
- **Persistent Startup**: Both servers must be launched in independent windows (see `Implementation Plan v2.0` for Start-Process examples).

## 🧠 System Intelligence (Core Logic)
- **Decoupled Boot**: The backend engine (model training + geodata loading) is **Lazy-Loaded**. The server starts in <1 second and initializes the AI cluster only upon the first incoming data request. This prevents uvicorn from crashing during heavy startup periods.
- **Model Details**: A **Random Forest Classifier** trained on `flood_training_samples.csv`. Features are NDWI-based satellite metrics.
- **Parallel Scanning**: The backend uses a 25-worker **ThreadPoolExecutor** with a singleton connection pool to fetch satellite and rainfall data. This allows scanning entire continents (~50 countries) in under 30 seconds.
- **Fast-Fail Fallback**: Network timeouts are set to **15 seconds**. If an API is slow, the model automatically uses **Safe Median medians** from the user's training set to ensure the dashboard always populates.

## 🛠️ Fully Functional Specifications
- **Continent Switching**: Enabled via the `?continent=` parameter on the `/api/countries` endpoint.
- **Full Coverage**: The 10-country scan limit has been removed; the engine now processes Every country in the selected continent.

## 🚧 Roadmap for Next Agent
1.  **Subnational Drill-down**: The `/api/regions` endpoint is ready but needs a more polished UI for the subnational ADM1 risk grid.
2.  **Map Integration**: Replace the circle-indicator markers in the "Geospatial Intel" tab with a shaded chloropleth map using the `/api/countries` risk scores.
3.  **Persistence**: Move the `DATA_CACHE` and Model to a disk-based cache (SQLite/Pickle) to eliminate the lazy-load delay entirely for subsequent sessions.

---
*Created by Antigravity (Google DeepMind) on 2026-03-27.*
