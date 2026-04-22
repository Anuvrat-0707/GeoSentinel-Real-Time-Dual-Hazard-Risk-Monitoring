import type { CountryRisk, RegionRisk, ScanStatus, Continent } from '../types/flood';

/* ────────────────────────────────────────────────────────
   Helpers
   ──────────────────────────────────────────────────────── */
function riskBand(score: number) {
  if (score >= 0.7) return 'High' as const;
  if (score >= 0.4) return 'Medium' as const;
  return 'Low' as const;
}

function r(min: number, max: number, decimals = 2) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

function makeCountry(
  name: string,
  iso3: string,
  continent: Continent,
  riskScore: number,
  lat: number,
  lon: number,
): CountryRisk {
  const score = parseFloat(riskScore.toFixed(3));
  return {
    name,
    iso3,
    continent,
    riskScore: score,
    riskBand: riskBand(score),
    modelProbability: r(0.1, 0.95),
    rainfall24h: r(0, 120),
    rainfall72h: r(0, 300),
    rainMaxHourly: r(0, 40),
    rainSource: Math.random() > 0.3 ? 'NASA POWER' : 'Open-Meteo',
    cloudCover: r(5, 65),
    sceneTime: new Date(Date.now() - Math.random() * 5 * 86400000).toISOString(),
    sceneId: `S2B_MSIL2A_${Date.now()}`,
    satelliteStatus: Math.random() > 0.2 ? 'Live Sentinel-2' : 'Metadata only',
    dataReliability: Math.random() > 0.3 ? 'High' : 'Moderate',
    latitude: lat,
    longitude: lon,
  };
}

/* ────────────────────────────────────────────────────────
   Mock Countries
   ──────────────────────────────────────────────────────── */
export const MOCK_COUNTRIES: CountryRisk[] = [
  // Asia
  makeCountry('India', 'IND', 'Asia', 0.82, 20.59, 78.96),
  makeCountry('Bangladesh', 'BGD', 'Asia', 0.91, 23.68, 90.35),
  makeCountry('Pakistan', 'PAK', 'Asia', 0.73, 30.37, 69.34),
  makeCountry('China', 'CHN', 'Asia', 0.61, 35.86, 104.19),
  makeCountry('Indonesia', 'IDN', 'Asia', 0.67, -0.78, 113.92),
  makeCountry('Thailand', 'THA', 'Asia', 0.55, 15.87, 100.99),
  makeCountry('Vietnam', 'VNM', 'Asia', 0.48, 14.05, 108.27),
  makeCountry('Myanmar', 'MMR', 'Asia', 0.72, 21.91, 95.95),
  makeCountry('Philippines', 'PHL', 'Asia', 0.78, 12.87, 121.77),
  makeCountry('Japan', 'JPN', 'Asia', 0.35, 36.20, 138.25),
  makeCountry('South Korea', 'KOR', 'Asia', 0.29, 35.90, 127.76),
  makeCountry('Nepal', 'NPL', 'Asia', 0.64, 28.39, 84.12),
  // Africa
  makeCountry('Nigeria', 'NGA', 'Africa', 0.76, 9.08, 8.67),
  makeCountry('Sudan', 'SDN', 'Africa', 0.68, 12.86, 30.21),
  makeCountry('Mozambique', 'MOZ', 'Africa', 0.71, -18.66, 35.52),
  makeCountry('Kenya', 'KEN', 'Africa', 0.53, -0.02, 37.90),
  makeCountry('Ethiopia', 'ETH', 'Africa', 0.45, 9.14, 40.48),
  makeCountry('South Africa', 'ZAF', 'Africa', 0.32, -30.55, 22.93),
  makeCountry('Ghana', 'GHA', 'Africa', 0.58, 7.94, -1.02),
  makeCountry('Tanzania', 'TZA', 'Africa', 0.41, -6.36, 34.88),
  // Europe
  makeCountry('Germany', 'DEU', 'Europe', 0.38, 51.16, 10.45),
  makeCountry('Italy', 'ITA', 'Europe', 0.42, 41.87, 12.56),
  makeCountry('United Kingdom', 'GBR', 'Europe', 0.36, 55.37, -3.43),
  makeCountry('France', 'FRA', 'Europe', 0.33, 46.22, 2.21),
  makeCountry('Spain', 'ESP', 'Europe', 0.28, 40.46, -3.74),
  makeCountry('Romania', 'ROU', 'Europe', 0.44, 45.94, 24.96),
  // South America
  makeCountry('Brazil', 'BRA', 'South America', 0.74, -14.23, -51.92),
  makeCountry('Colombia', 'COL', 'South America', 0.62, 4.57, -74.29),
  makeCountry('Peru', 'PER', 'South America', 0.51, -9.18, -75.01),
  makeCountry('Argentina', 'ARG', 'South America', 0.34, -38.41, -63.61),
  // North America
  makeCountry('United States', 'USA', 'North America', 0.41, 37.09, -95.71),
  makeCountry('Mexico', 'MEX', 'North America', 0.56, 23.63, -102.55),
  makeCountry('Canada', 'CAN', 'North America', 0.25, 56.13, -106.34),
  // Oceania
  makeCountry('Australia', 'AUS', 'Oceania', 0.39, -25.27, 133.77),
  makeCountry('Papua New Guinea', 'PNG', 'Oceania', 0.63, -6.31, 143.95),
];

/* ────────────────────────────────────────────────────────
   Mock Regions Definition
   ──────────────────────────────────────────────────────── */
function makeRegion(
  name: string,
  country: string,
  iso3: string,
  riskScore: number,
  lat: number,
  lon: number,
): RegionRisk {
  const score = parseFloat(riskScore.toFixed(3));
  return {
    name,
    country,
    iso3,
    riskScore: score,
    riskBand: riskBand(score),
    modelProbability: r(0.1, 0.95),
    rainfall24h: r(0, 120),
    rainfall72h: r(0, 300),
    rainMaxHourly: r(0, 40),
    rainSource: Math.random() > 0.3 ? 'NASA POWER' : 'Open-Meteo',
    cloudCover: r(5, 65),
    sceneTime: new Date(Date.now() - Math.random() * 5 * 86400000).toISOString(),
    satelliteStatus: Math.random() > 0.2 ? 'Live Sentinel-2' : 'Metadata only',
    dataReliability: Math.random() > 0.3 ? 'High' : 'Moderate',
    latitude: lat,
    longitude: lon,
  };
}

// Generate an array of regions from string arrays, with randomized coordinates roughly around the country center
function fromNames(iso3: string, countryName: string, centerLat: number, centerLon: number, names: string[], overrideScore?: number) {
  return names.map(n => makeRegion(
    n, 
    countryName, 
    iso3, 
    overrideScore ?? r(0.15, 0.95), 
    centerLat + r(-3, 3), 
    centerLon + r(-3, 3)
  ));
}

const REGION_NAMES: Record<string, string[]> = {
  // Asia
  IND: ['Assam', 'Bihar', 'West Bengal', 'Kerala', 'Uttar Pradesh', 'Maharashtra', 'Gujarat', 'Rajasthan', 'Tamil Nadu', 'Odisha'],
  BGD: ['Sylhet', 'Rangpur', 'Dhaka', 'Chittagong', 'Khulna', 'Rajshahi', 'Barisal', 'Mymensingh'],
  PAK: ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Gilgit-Baltistan', 'Azad Kashmir'],
  CHN: ['Guangdong', 'Sichuan', 'Henan', 'Shandong', 'Jiangsu', 'Hubei', 'Zhejiang', 'Hunan', 'Fujian', 'Anhui'],
  IDN: ['West Java', 'East Java', 'Central Java', 'North Sumatra', 'Banten', 'DKI Jakarta', 'South Sulawesi', 'Lampung'],
  THA: ['Bangkok', 'Nakhon Ratchasima', 'Ubon Ratchathani', 'Khon Kaen', 'Chiang Mai', 'Buriram', 'Udon Thani', 'Surat Thani'],
  VNM: ['Ho Chi Minh City', 'Hanoi', 'Thanh Hoa', 'Nghe An', 'Dong Nai', 'Binh Duong', 'Hai Phong', 'An Giang'],
  MMR: ['Yangon', 'Ayeyarwady', 'Mandalay', 'Bago', 'Sagaing', 'Magway', 'Shan', 'Rakhine'],
  PHL: ['Metro Manila', 'Cebu', 'Cavite', 'Bulacan', 'Laguna', 'Pangasinan', 'Rizal', 'Batangas', 'Iloilo'],
  JPN: ['Tokyo', 'Kanagawa', 'Osaka', 'Aichi', 'Saitama', 'Chiba', 'Hyogo', 'Hokkaido', 'Fukuoka'],
  KOR: ['Seoul', 'Gyeonggi', 'Busan', 'Gyeongnam', 'Incheon', 'Gyeongbuk', 'Daegu', 'Chungnam'],
  NPL: ['Bagmati', 'Province 1', 'Lumbini', 'Madhesh', 'Sudurpashchim', 'Gandaki', 'Karnali'],
  
  // Africa
  NGA: ['Lagos', 'Kano', 'Kaduna', 'Katsina', 'Oyo', 'Rivers', 'Bauchi', 'Jigawa', 'Benue', 'Anambra'],
  SDN: ['Khartoum', 'Gezira', 'South Darfur', 'Kassala', 'North Kordofan', 'White Nile', 'Red Sea'],
  MOZ: ['Nampula', 'Zambezia', 'Zambezia', 'Tete', 'Cabo Delgado', 'Sofala', 'Maputo'],
  KEN: ['Nairobi', 'Kiambu', 'Kakamega', 'Nakuru', 'Meru', 'Machakos', 'Kisii', 'Kilifi'],
  ETH: ['Oromia', 'Amhara', 'SNNPR', 'Somali', 'Tigray', 'Afar', 'Addis Ababa', 'Benishangul-Gumuz'],
  ZAF: ['Gauteng', 'KwaZulu-Natal', 'Western Cape', 'Eastern Cape', 'Limpopo', 'Mpumalanga', 'North West'],
  GHA: ['Ashanti', 'Greater Accra', 'Eastern', 'Central', 'Western', 'Northern', 'Volta'],
  TZA: ['Dar es Salaam', 'Mwanza', 'Kagera', 'Mbeya', 'Dodoma', 'Morogoro', 'Tanga', 'Tabora'],

  // Europe
  DEU: ['North Rhine-Westphalia', 'Bavaria', 'Baden-Württemberg', 'Lower Saxony', 'Hesse', 'Saxony', 'Berlin'],
  ITA: ['Lombardy', 'Lazio', 'Campania', 'Sicily', 'Veneto', 'Emilia-Romagna', 'Piedmont', 'Apulia'],
  GBR: ['Greater London', 'West Midlands', 'Greater Manchester', 'West Yorkshire', 'Hampshire', 'Kent'],
  FRA: ['Île-de-France', 'Auvergne-Rhône-Alpes', 'Nouvelle-Aquitaine', 'Occitanie', 'Hauts-de-France'],
  ESP: ['Andalusia', 'Catalonia', 'Madrid', 'Valencian Community', 'Galicia', 'Castile and León', 'Basque Country'],
  ROU: ['Bucharest', 'Iași', 'Prahova', 'Cluj', 'Constanța', 'Timiș', 'Dolj', 'Suceava'],

  // South America
  BRA: ['São Paulo', 'Minas Gerais', 'Rio de Janeiro', 'Bahia', 'Paraná', 'Rio Grande do Sul', 'Pernambuco', 'Ceará'],
  COL: ['Bogotá', 'Antioquia', 'Valle del Cauca', 'Cundinamarca', 'Atlántico', 'Bolívar', 'Santander'],
  PER: ['Lima', 'Piura', 'La Libertad', 'Cajamarca', 'Puno', 'Junín', 'Cusco', 'Arequipa'],
  ARG: ['Buenos Aires', 'Córdoba', 'Santa Fe', 'Mendoza', 'Tucumán', 'Entre Ríos', 'Salta'],

  // North America
  USA: ['California', 'Texas', 'Florida', 'New York', 'Pennsylvania', 'Illinois', 'Ohio', 'Georgia', 'North Carolina', 'Michigan'],
  MEX: ['State of Mexico', 'Mexico City', 'Jalisco', 'Veracruz', 'Puebla', 'Guanajuato', 'Nuevo León', 'Chiapas'],
  CAN: ['Ontario', 'Quebec', 'British Columbia', 'Alberta', 'Manitoba', 'Saskatchewan', 'Nova Scotia'],

  // Oceania
  AUS: ['New South Wales', 'Victoria', 'Queensland', 'Western Australia', 'South Australia', 'Tasmania'],
  PNG: ['Morobe', 'Eastern Highlands', 'Southern Highlands', 'Madang', 'East Sepik', 'Enga', 'Western Highlands'],
};

export function getMockRegions(iso3: string): RegionRisk[] {
  const country = MOCK_COUNTRIES.find((c) => c.iso3 === iso3);
  if (!country) return [];
  
  const names = REGION_NAMES[iso3] || Array.from({length: 6}, (_, i) => `Region ${i + 1}`);
  return fromNames(iso3, country.name, country.latitude, country.longitude, names);
}

/* ────────────────────────────────────────────────────────
   Mock Scan Status
   ──────────────────────────────────────────────────────── */
export function getMockScanStatus(): ScanStatus {
  const countries = MOCK_COUNTRIES;
  const highCount = countries.filter((c) => c.riskBand === 'High').length;
  const mediumCount = countries.filter((c) => c.riskBand === 'Medium').length;
  const lowCount = countries.filter((c) => c.riskBand === 'Low').length;
  const top = [...countries].sort((a, b) => b.riskScore - a.riskScore)[0];
  return {
    timestamp: new Date().toISOString(),
    countriesScanned: countries.length,
    highRiskCount: highCount,
    mediumRiskCount: mediumCount,
    lowRiskCount: lowCount,
    satelliteCoverage: 82,
    averageRisk: parseFloat(
      (countries.reduce((s, c) => s + c.riskScore, 0) / countries.length).toFixed(3),
    ),
    topCountry: top.name,
    topCountryScore: top.riskScore,
    rainfallProvider: 'NASA POWER',
    continent: 'Asia', // Defaulted, usually dynamic in python backend
  };
}
