import client from './client';
import type { WildfireCountryRisk, WildfireRegionRisk, WildfireScanStatus } from '../types/wildfire';

// ── Wildfire mock data — shown instantly while backend scans ──────────────
const WF_ASIA: WildfireCountryRisk[] = [
  { name:'India',        iso3:'IND', continent:'Asia', riskScore:0.612, riskBand:'Medium', ndvi:0.38, lstMean:34.2, lstMax:48.1, lstSource:'Open-Meteo', cloudCover:22, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:20.59, longitude:78.96 },
  { name:'Pakistan',     iso3:'PAK', continent:'Asia', riskScore:0.701, riskBand:'High',   ndvi:0.21, lstMean:41.5, lstMax:52.3, lstSource:'Open-Meteo', cloudCover:8,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:30.37, longitude:69.34 },
  { name:'Saudi Arabia', iso3:'SAU', continent:'Asia', riskScore:0.689, riskBand:'Medium', ndvi:0.14, lstMean:43.1, lstMax:55.0, lstSource:'Open-Meteo', cloudCover:3,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:23.88, longitude:45.07 },
  { name:'Iran',         iso3:'IRN', continent:'Asia', riskScore:0.654, riskBand:'Medium', ndvi:0.22, lstMean:38.7, lstMax:49.2, lstSource:'Open-Meteo', cloudCover:11, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:32.42, longitude:53.68 },
  { name:'Iraq',         iso3:'IRQ', continent:'Asia', riskScore:0.631, riskBand:'Medium', ndvi:0.19, lstMean:40.2, lstMax:51.8, lstSource:'Open-Meteo', cloudCover:5,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:33.22, longitude:43.67 },
  { name:'China',        iso3:'CHN', continent:'Asia', riskScore:0.521, riskBand:'Medium', ndvi:0.44, lstMean:29.8, lstMax:38.4, lstSource:'Open-Meteo', cloudCover:35, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:35.86, longitude:104.19 },
  { name:'Afghanistan',  iso3:'AFG', continent:'Asia', riskScore:0.598, riskBand:'Medium', ndvi:0.18, lstMean:36.4, lstMax:47.1, lstSource:'Open-Meteo', cloudCover:7,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:33.93, longitude:67.70 },
  { name:'Myanmar',      iso3:'MMR', continent:'Asia', riskScore:0.487, riskBand:'Medium', ndvi:0.51, lstMean:31.2, lstMax:42.0, lstSource:'Open-Meteo', cloudCover:48, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:21.91, longitude:95.95 },
  { name:'Thailand',     iso3:'THA', continent:'Asia', riskScore:0.463, riskBand:'Medium', ndvi:0.55, lstMean:30.1, lstMax:40.5, lstSource:'Open-Meteo', cloudCover:41, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:15.87, longitude:100.99 },
  { name:'Vietnam',      iso3:'VNM', continent:'Asia', riskScore:0.441, riskBand:'Medium', ndvi:0.58, lstMean:29.4, lstMax:38.9, lstSource:'Open-Meteo', cloudCover:52, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:14.05, longitude:108.27 },
  { name:'Indonesia',    iso3:'IDN', continent:'Asia', riskScore:0.412, riskBand:'Medium', ndvi:0.62, lstMean:28.7, lstMax:37.2, lstSource:'Open-Meteo', cloudCover:58, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-0.78, longitude:113.92 },
  { name:'Philippines',  iso3:'PHL', continent:'Asia', riskScore:0.389, riskBand:'Low',    ndvi:0.66, lstMean:27.9, lstMax:36.1, lstSource:'Open-Meteo', cloudCover:61, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:12.87, longitude:121.77 },
  { name:'Bangladesh',   iso3:'BGD', continent:'Asia', riskScore:0.371, riskBand:'Low',    ndvi:0.68, lstMean:27.3, lstMax:35.8, lstSource:'Open-Meteo', cloudCover:55, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:23.68, longitude:90.35 },
  { name:'Japan',        iso3:'JPN', continent:'Asia', riskScore:0.298, riskBand:'Low',    ndvi:0.72, lstMean:22.1, lstMax:31.4, lstSource:'Open-Meteo', cloudCover:44, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:36.20, longitude:138.25 },
  { name:'South Korea',  iso3:'KOR', continent:'Asia', riskScore:0.271, riskBand:'Low',    ndvi:0.74, lstMean:21.4, lstMax:30.2, lstSource:'Open-Meteo', cloudCover:38, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:35.90, longitude:127.76 },
];

const WF_AFRICA: WildfireCountryRisk[] = [
  { name:'Sudan',        iso3:'SDN', continent:'Africa', riskScore:0.724, riskBand:'High',   ndvi:0.16, lstMean:44.2, lstMax:54.1, lstSource:'Open-Meteo', cloudCover:4,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:12.86, longitude:30.21 },
  { name:'Mali',         iso3:'MLI', continent:'Africa', riskScore:0.698, riskBand:'Medium', ndvi:0.19, lstMean:42.1, lstMax:52.8, lstSource:'Open-Meteo', cloudCover:6,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:17.57, longitude:-3.99 },
  { name:'Niger',        iso3:'NER', continent:'Africa', riskScore:0.681, riskBand:'Medium', ndvi:0.17, lstMean:43.5, lstMax:53.2, lstSource:'Open-Meteo', cloudCover:3,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:17.60, longitude:8.08 },
  { name:'Nigeria',      iso3:'NGA', continent:'Africa', riskScore:0.612, riskBand:'Medium', ndvi:0.38, lstMean:35.8, lstMax:46.2, lstSource:'Open-Meteo', cloudCover:28, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:9.08,  longitude:8.67 },
  { name:'Ethiopia',     iso3:'ETH', continent:'Africa', riskScore:0.541, riskBand:'Medium', ndvi:0.42, lstMean:32.4, lstMax:43.1, lstSource:'Open-Meteo', cloudCover:31, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:9.14,  longitude:40.48 },
  { name:'Kenya',        iso3:'KEN', continent:'Africa', riskScore:0.489, riskBand:'Medium', ndvi:0.49, lstMean:30.1, lstMax:40.8, lstSource:'Open-Meteo', cloudCover:36, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-0.02, longitude:37.90 },
  { name:'Mozambique',   iso3:'MOZ', continent:'Africa', riskScore:0.461, riskBand:'Medium', ndvi:0.52, lstMean:29.4, lstMax:39.2, lstSource:'Open-Meteo', cloudCover:42, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-18.66,longitude:35.52 },
  { name:'South Africa', iso3:'ZAF', continent:'Africa', riskScore:0.381, riskBand:'Low',    ndvi:0.61, lstMean:24.8, lstMax:34.1, lstSource:'Open-Meteo', cloudCover:29, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-30.55,longitude:22.93 },
];

const WF_EUROPE: WildfireCountryRisk[] = [
  { name:'Spain',        iso3:'ESP', continent:'Europe', riskScore:0.541, riskBand:'Medium', ndvi:0.41, lstMean:32.1, lstMax:42.8, lstSource:'Open-Meteo', cloudCover:18, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:40.46, longitude:-3.74 },
  { name:'Portugal',     iso3:'PRT', continent:'Europe', riskScore:0.512, riskBand:'Medium', ndvi:0.43, lstMean:31.4, lstMax:41.2, lstSource:'Open-Meteo', cloudCover:21, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:39.39, longitude:-8.22 },
  { name:'Greece',       iso3:'GRC', continent:'Europe', riskScore:0.498, riskBand:'Medium', ndvi:0.44, lstMean:30.8, lstMax:40.5, lstSource:'Open-Meteo', cloudCover:15, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:39.07, longitude:21.82 },
  { name:'Italy',        iso3:'ITA', continent:'Europe', riskScore:0.421, riskBand:'Medium', ndvi:0.52, lstMean:28.4, lstMax:37.9, lstSource:'Open-Meteo', cloudCover:24, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:41.87, longitude:12.56 },
  { name:'France',       iso3:'FRA', continent:'Europe', riskScore:0.334, riskBand:'Low',    ndvi:0.61, lstMean:24.2, lstMax:33.8, lstSource:'Open-Meteo', cloudCover:38, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:46.22, longitude:2.21 },
  { name:'Germany',      iso3:'DEU', continent:'Europe', riskScore:0.289, riskBand:'Low',    ndvi:0.67, lstMean:21.8, lstMax:30.4, lstSource:'Open-Meteo', cloudCover:45, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:51.16, longitude:10.45 },
];

const WF_NORTH_AMERICA: WildfireCountryRisk[] = [
  { name:'United States', iso3:'USA', continent:'North America', riskScore:0.589, riskBand:'Medium', ndvi:0.39, lstMean:33.8, lstMax:44.2, lstSource:'Open-Meteo', cloudCover:22, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:37.09, longitude:-95.71 },
  { name:'Mexico',        iso3:'MEX', continent:'North America', riskScore:0.541, riskBand:'Medium', ndvi:0.43, lstMean:31.4, lstMax:42.1, lstSource:'Open-Meteo', cloudCover:28, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:23.63, longitude:-102.55 },
  { name:'Canada',        iso3:'CAN', continent:'North America', riskScore:0.312, riskBand:'Low',    ndvi:0.69, lstMean:19.2, lstMax:28.8, lstSource:'Open-Meteo', cloudCover:41, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:56.13, longitude:-106.34 },
];

const WF_SOUTH_AMERICA: WildfireCountryRisk[] = [
  { name:'Brazil',    iso3:'BRA', continent:'South America', riskScore:0.634, riskBand:'Medium', ndvi:0.35, lstMean:36.2, lstMax:46.8, lstSource:'Open-Meteo', cloudCover:31, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-14.23, longitude:-51.92 },
  { name:'Bolivia',   iso3:'BOL', continent:'South America', riskScore:0.578, riskBand:'Medium', ndvi:0.41, lstMean:33.1, lstMax:43.4, lstSource:'Open-Meteo', cloudCover:27, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-16.29, longitude:-63.58 },
  { name:'Colombia',  iso3:'COL', continent:'South America', riskScore:0.489, riskBand:'Medium', ndvi:0.52, lstMean:29.8, lstMax:39.2, lstSource:'Open-Meteo', cloudCover:44, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:4.57,   longitude:-74.29 },
  { name:'Argentina', iso3:'ARG', continent:'South America', riskScore:0.398, riskBand:'Low',    ndvi:0.58, lstMean:26.4, lstMax:35.8, lstSource:'Open-Meteo', cloudCover:33, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-38.41, longitude:-63.61 },
];

const WF_OCEANIA: WildfireCountryRisk[] = [
  { name:'Australia',        iso3:'AUS', continent:'Oceania', riskScore:0.612, riskBand:'Medium', ndvi:0.34, lstMean:36.8, lstMax:47.2, lstSource:'Open-Meteo', cloudCover:14, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-25.27, longitude:133.77 },
  { name:'Papua New Guinea',  iso3:'PNG', continent:'Oceania', riskScore:0.341, riskBand:'Low',    ndvi:0.71, lstMean:24.1, lstMax:33.8, lstSource:'Open-Meteo', cloudCover:62, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:-6.31,  longitude:143.95 },
];

const WF_ALL = [...WF_ASIA, ...WF_AFRICA, ...WF_EUROPE, ...WF_NORTH_AMERICA, ...WF_SOUTH_AMERICA, ...WF_OCEANIA];

function getWfMock(continent: string): WildfireCountryRisk[] {
  switch (continent) {
    case 'Asia':          return WF_ASIA;
    case 'Africa':        return WF_AFRICA;
    case 'Europe':        return WF_EUROPE;
    case 'North America': return WF_NORTH_AMERICA;
    case 'South America': return WF_SOUTH_AMERICA;
    case 'Oceania':       return WF_OCEANIA;
    default:              return WF_ALL;
  }
}

export async function fetchWildfireCountries(continent: string = 'Asia'): Promise<WildfireCountryRisk[]> {
  try {
    const { data } = await client.get<WildfireCountryRisk[]>('/wildfire/countries', {
      params: { continent },
    });
    // If backend returns real data, use it; otherwise fall back to mock
    if (data && data.length > 0) return data;
    return getWfMock(continent);
  } catch {
    return getWfMock(continent);
  }
}

// Mock regions per country for instant drilldown
const WF_MOCK_REGIONS: Record<string, WildfireRegionRisk[]> = {
  IND: [
    { name:'Rajasthan',      country:'India', iso3:'IND', riskScore:0.681, riskBand:'Medium', ndvi:0.22, lstMean:41.2, lstMax:52.1, lstSource:'Open-Meteo', cloudCover:8,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:27.02, longitude:74.21 },
    { name:'Gujarat',        country:'India', iso3:'IND', riskScore:0.654, riskBand:'Medium', ndvi:0.26, lstMean:39.4, lstMax:50.2, lstSource:'Open-Meteo', cloudCover:11, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:22.25, longitude:71.19 },
    { name:'Maharashtra',    country:'India', iso3:'IND', riskScore:0.612, riskBand:'Medium', ndvi:0.31, lstMean:36.8, lstMax:47.4, lstSource:'Open-Meteo', cloudCover:18, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:19.75, longitude:75.71 },
    { name:'Madhya Pradesh', country:'India', iso3:'IND', riskScore:0.589, riskBand:'Medium', ndvi:0.34, lstMean:35.2, lstMax:45.8, lstSource:'Open-Meteo', cloudCover:22, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:22.97, longitude:78.65 },
    { name:'Uttar Pradesh',  country:'India', iso3:'IND', riskScore:0.541, riskBand:'Medium', ndvi:0.39, lstMean:33.1, lstMax:43.2, lstSource:'Open-Meteo', cloudCover:28, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:26.84, longitude:80.94 },
    { name:'Karnataka',      country:'India', iso3:'IND', riskScore:0.498, riskBand:'Medium', ndvi:0.44, lstMean:30.8, lstMax:40.5, lstSource:'Open-Meteo', cloudCover:34, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:15.31, longitude:75.71 },
    { name:'Andhra Pradesh', country:'India', iso3:'IND', riskScore:0.471, riskBand:'Medium', ndvi:0.47, lstMean:29.4, lstMax:39.1, lstSource:'Open-Meteo', cloudCover:38, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:15.91, longitude:79.73 },
    { name:'Tamil Nadu',     country:'India', iso3:'IND', riskScore:0.412, riskBand:'Medium', ndvi:0.53, lstMean:27.8, lstMax:37.2, lstSource:'Open-Meteo', cloudCover:44, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:11.12, longitude:78.65 },
    { name:'West Bengal',    country:'India', iso3:'IND', riskScore:0.371, riskBand:'Low',    ndvi:0.61, lstMean:25.4, lstMax:34.8, lstSource:'Open-Meteo', cloudCover:52, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:22.98, longitude:87.85 },
    { name:'Kerala',         country:'India', iso3:'IND', riskScore:0.298, riskBand:'Low',    ndvi:0.72, lstMean:22.1, lstMax:31.4, lstSource:'Open-Meteo', cloudCover:61, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:10.85, longitude:76.27 },
  ],
  SAU: [
    { name:'Riyadh Region',   country:'Saudi Arabia', iso3:'SAU', riskScore:0.712, riskBand:'High',   ndvi:0.12, lstMean:44.8, lstMax:55.2, lstSource:'Open-Meteo', cloudCover:3,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:24.68, longitude:46.72 },
    { name:'Eastern Region',  country:'Saudi Arabia', iso3:'SAU', riskScore:0.698, riskBand:'Medium', ndvi:0.14, lstMean:43.2, lstMax:53.8, lstSource:'Open-Meteo', cloudCover:4,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:25.41, longitude:49.58 },
    { name:'Makkah Region',   country:'Saudi Arabia', iso3:'SAU', riskScore:0.671, riskBand:'Medium', ndvi:0.16, lstMean:41.8, lstMax:52.1, lstSource:'Open-Meteo', cloudCover:6,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:21.38, longitude:40.71 },
    { name:'Tabuk Region',    country:'Saudi Arabia', iso3:'SAU', riskScore:0.641, riskBand:'Medium', ndvi:0.18, lstMean:40.1, lstMax:50.4, lstSource:'Open-Meteo', cloudCover:5,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:28.38, longitude:36.55 },
    { name:'Najran Region',   country:'Saudi Arabia', iso3:'SAU', riskScore:0.612, riskBand:'Medium', ndvi:0.21, lstMean:38.4, lstMax:48.8, lstSource:'Open-Meteo', cloudCover:8,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:17.49, longitude:44.13 },
  ],
  CHN: [
    { name:'Xinjiang',  country:'China', iso3:'CHN', riskScore:0.634, riskBand:'Medium', ndvi:0.21, lstMean:38.2, lstMax:48.8, lstSource:'Open-Meteo', cloudCover:9,  sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:41.19, longitude:85.29 },
    { name:'Inner Mongolia', country:'China', iso3:'CHN', riskScore:0.598, riskBand:'Medium', ndvi:0.28, lstMean:35.4, lstMax:45.2, lstSource:'Open-Meteo', cloudCover:14, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:44.09, longitude:113.94 },
    { name:'Sichuan',   country:'China', iso3:'CHN', riskScore:0.512, riskBand:'Medium', ndvi:0.41, lstMean:30.8, lstMax:40.4, lstSource:'Open-Meteo', cloudCover:38, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:30.65, longitude:102.71 },
    { name:'Yunnan',    country:'China', iso3:'CHN', riskScore:0.489, riskBand:'Medium', ndvi:0.48, lstMean:28.4, lstMax:38.1, lstSource:'Open-Meteo', cloudCover:42, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:25.04, longitude:101.71 },
    { name:'Guangdong', country:'China', iso3:'CHN', riskScore:0.398, riskBand:'Low',    ndvi:0.58, lstMean:24.8, lstMax:34.2, lstSource:'Open-Meteo', cloudCover:55, sceneTime:null, satelliteStatus:'Estimated', dataReliability:'Moderate', latitude:23.37, longitude:113.50 },
  ],
};

function getWfMockRegions(iso3: string): WildfireRegionRisk[] {
  if (WF_MOCK_REGIONS[iso3]) return WF_MOCK_REGIONS[iso3];
  // Generic fallback for any country
  const country = WF_ALL.find(c => c.iso3 === iso3);
  if (!country) return [];
  const zones = ['Northern Zone','Southern Zone','Eastern Zone','Western Zone','Central Zone','Coastal Zone'];
  return zones.map((name, i) => ({
    name, country: country.name, iso3,
    riskScore: Math.max(0.1, country.riskScore - i * 0.05),
    riskBand: country.riskScore - i * 0.05 >= 0.7 ? 'High' : country.riskScore - i * 0.05 >= 0.4 ? 'Medium' : 'Low',
    ndvi: country.ndvi ? country.ndvi + i * 0.03 : null,
    lstMean: country.lstMean - i * 1.2,
    lstMax: country.lstMax - i * 1.2,
    lstSource: 'Open-Meteo',
    cloudCover: country.cloudCover,
    sceneTime: null,
    satelliteStatus: 'Estimated',
    dataReliability: 'Moderate',
    latitude: country.latitude + (i - 2) * 1.5,
    longitude: country.longitude + (i - 2) * 1.5,
  } as WildfireRegionRisk));
}

export async function fetchWildfireRegions(iso3: string): Promise<WildfireRegionRisk[]> {
  try {
    const { data } = await client.get<WildfireRegionRisk[]>('/wildfire/regions', {
      params: { country: iso3 },
    });
    if (data && data.length > 0) return data;
    return getWfMockRegions(iso3);
  } catch {
    return getWfMockRegions(iso3);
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
