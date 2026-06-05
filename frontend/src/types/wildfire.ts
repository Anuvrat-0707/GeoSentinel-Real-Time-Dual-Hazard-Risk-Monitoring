import type { RiskBand, Continent } from './flood';

export interface WildfireCountryRisk {
  name: string;
  iso3: string;
  continent: Continent;
  riskScore: number;
  riskBand: RiskBand;
  ndvi: number | null;
  lstMean: number;
  lstMax: number;
  lstSource: string;
  cloudCover: number;
  sceneTime: string | null;
  satelliteStatus: string;
  dataReliability: string;
  latitude: number;
  longitude: number;
}

export interface WildfireRegionRisk {
  name: string;
  country: string;
  iso3: string;
  riskScore: number;
  riskBand: RiskBand;
  ndvi: number | null;
  ndviSource?: string | null;
  lstMean: number;
  lstMax: number;
  lstSource: string;
  cloudCover: number;
  sceneTime: string | null;
  satelliteStatus: string;
  dataReliability: string;
  latitude: number;
  longitude: number;
}

export interface WildfireScanStatus {
  timestamp: string;
  countriesScanned: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  averageRisk: number;
  topCountry: string;
  topCountryScore: number;
  continent: Continent;
}
