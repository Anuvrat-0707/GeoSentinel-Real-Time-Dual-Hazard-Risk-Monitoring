import client from './client';
import type { CountryRisk, RegionRisk, ScanStatus } from '../types/flood';
import { MOCK_COUNTRIES, getMockRegions, getMockScanStatus } from './mockData';

const USE_MOCK = false; // flip to true when FastAPI backend is unavailable

/* ────────────────────────────────────────────────────────
   Countries
   ──────────────────────────────────────────────────────── */
export async function fetchCountries(continent: string = 'Asia'): Promise<CountryRisk[]> {
  if (USE_MOCK) {
    return MOCK_COUNTRIES.filter((c) => continent === 'All' || c.continent === continent);
  }
  try {
    const { data } = await client.get<CountryRisk[]>('/countries', {
      params: { continent },
    });
    return data;
  } catch {
    // Fallback to mock data if backend is unreachable
    return MOCK_COUNTRIES.filter((c) => continent === 'All' || c.continent === continent);
  }
}

/* ────────────────────────────────────────────────────────
   Regions
   ──────────────────────────────────────────────────────── */
export async function fetchRegions(iso3: string): Promise<RegionRisk[]> {
  if (USE_MOCK) {
    await delay(400);
    return getMockRegions(iso3);
  }
  try {
    const { data } = await client.get<RegionRisk[]>('/regions', {
      params: { country: iso3 },
    });
    return data;
  } catch {
    return getMockRegions(iso3);
  }
}

/* ────────────────────────────────────────────────────────
   Scan Status
   ──────────────────────────────────────────────────────── */
export async function fetchScanStatus(continent: string = 'Asia'): Promise<ScanStatus> {
  if (USE_MOCK) {
    await delay(300);
    return getMockScanStatus();
  }
  try {
    const { data } = await client.get<ScanStatus>('/scan', {
      params: { continent },
    });
    return data;
  } catch {
    return getMockScanStatus();
  }
}

/* ────────────────────────────────────────────────────────
   Refresh (clears TTL caches, triggers background rescan)
   ──────────────────────────────────────────────────────── */
export async function triggerRefresh(continent: string = 'Asia'): Promise<void> {
  try {
    await client.post('/refresh', null, { params: { continent } });
  } catch {
    // best-effort
  }
}

/* ────────────────────────────────────────────────────────
   Utility
   ──────────────────────────────────────────────────────── */
function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
