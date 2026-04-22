export type RiskBand = 'High' | 'Medium' | 'Low';

export type HazardType = 'flood' | 'wildfire';

export type Continent =
  | 'Africa'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'South America'
  | 'Oceania';

export interface CountryRisk {
  name: string;
  iso3: string;
  continent: Continent;
  riskScore: number;
  riskBand: RiskBand;
  modelProbability: number;
  rainfall24h: number;
  rainfall72h: number;
  rainMaxHourly: number;
  rainSource: string;
  cloudCover: number;
  sceneTime: string | null;
  sceneId: string;
  satelliteStatus: string;
  dataReliability: string;
  latitude: number;
  longitude: number;
}

export interface RegionRisk {
  name: string;
  country: string;
  iso3: string;
  riskScore: number;
  riskBand: RiskBand;
  modelProbability: number;
  rainfall24h: number;
  rainfall72h: number;
  rainMaxHourly: number;
  rainSource: string;
  cloudCover: number;
  sceneTime: string | null;
  satelliteStatus: string;
  dataReliability: string;
  latitude: number;
  longitude: number;
}

export interface ScanStatus {
  timestamp: string;
  countriesScanned: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  satelliteCoverage: number;
  averageRisk: number;
  topCountry: string;
  topCountryScore: number;
  rainfallProvider: string;
  continent: Continent;
}

export interface GeoFeature {
  type: 'Feature';
  properties: {
    name: string;
    iso3?: string;
    riskScore?: number;
    riskBand?: RiskBand;
  };
  geometry: {
    type: string;
    coordinates: number[][][] | number[][][][] ;
  };
}

export interface GeoJSON {
  type: 'FeatureCollection';
  features: GeoFeature[];
}
