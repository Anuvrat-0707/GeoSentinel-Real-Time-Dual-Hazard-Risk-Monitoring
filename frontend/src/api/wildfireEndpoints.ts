import client from './client';
import type { WildfireCountryRisk, WildfireRegionRisk, WildfireScanStatus } from '../types/wildfire';

export async function fetchWildfireCountries(continent: string = 'Asia'): Promise<WildfireCountryRisk[]> {
  try {
    const { data } = await client.get<WildfireCountryRisk[]>('/wildfire/countries', {
      params: { continent },
    });
    return data;
  } catch {
    return [];
  }
}

export async function fetchWildfireRegions(iso3: string): Promise<WildfireRegionRisk[]> {
  try {
    const { data } = await client.get<WildfireRegionRisk[]>('/wildfire/regions', {
      params: { country: iso3 },
    });
    return data;
  } catch {
    return [];
  }
}

export async function fetchWildfireScan(continent: string = 'Asia'): Promise<WildfireScanStatus | null> {
  try {
    const { data } = await client.get<WildfireScanStatus>('/wildfire/scan', {
      params: { continent },
    });
    return data;
  } catch {
    return null;
  }
}

export async function triggerWildfireRefresh(continent: string = 'Asia'): Promise<void> {
  try {
    await client.post('/wildfire/refresh', null, { params: { continent } });
  } catch {
    // best-effort
  }
}
