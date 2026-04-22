import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import RiskBadge from './RiskBadge';
import { useWildfireRegions } from '../hooks/useWildfireRegions';

interface Props { iso3: string; countryName: string; onBack?: () => void; }

function fireColor(score: number): string {
  if (score >= 0.7) return '#ef4444';
  if (score >= 0.55) return '#f97316';
  if (score >= 0.4) return '#f59e0b';
  if (score >= 0.25) return '#fbbf24';
  return '#10b981';
}

export default function WildfireRegionDrilldown({ iso3, countryName, onBack }: Props) {
  const { data: regionsData, isLoading, isError } = useWildfireRegions(iso3);
  const regions = regionsData as import('../types/wildfire').WildfireRegionRisk[] | undefined;
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const mapInitialized = useRef(false);

  // Init map — runs after first render when mapRef.current is available
  useEffect(() => {
    if (!mapRef.current || mapInitialized.current) return;
    mapInitialized.current = true;

    const map = L.map(mapRef.current, {
      center: [20, 78], zoom: 4,
      zoomControl: true, attributionControl: false,
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd', maxZoom: 19,
    }).addTo(map);
    leafletMap.current = map;

    return () => {
      map.remove();
      leafletMap.current = null;
      mapInitialized.current = false;
    };
  }, [iso3]);

  // Plot markers whenever regions data arrives
  useEffect(() => {
    const map = leafletMap.current;
    if (!map || !regions?.length) return;

    if (markersRef.current) {
      map.removeLayer(markersRef.current);
      markersRef.current = null;
    }

    const layer = L.layerGroup();
    const bounds: [number, number][] = [];

    regions.forEach(r => {
      if (!isFinite(r.latitude) || !isFinite(r.longitude)) return;
      bounds.push([r.latitude, r.longitude]);
      const color = fireColor(r.riskScore);
      const circle = L.circleMarker([r.latitude, r.longitude], {
        radius: 10 + r.riskScore * 10,
        fillColor: color, color,
        weight: 2, opacity: 0.9, fillOpacity: 0.6,
      });
      circle.bindTooltip(
        `<div style="font-family:system-ui;font-size:13px;padding:2px">
          <strong>${r.name}</strong><br/>
          <span style="color:${color};font-weight:700">● ${r.riskBand}</span> —
          <span style="font-family:monospace">${r.riskScore.toFixed(3)}</span><br/>
          <span style="color:#94a3b8;font-size:11px">
            NDVI: ${r.ndvi != null ? r.ndvi.toFixed(3) : '—'} | LST: ${r.lstMean.toFixed(1)}°C
          </span>
        </div>`,
        { direction: 'top', offset: [0, -8] }
      );
      layer.addLayer(circle);
    });

    layer.addTo(map);
    markersRef.current = layer;

    if (bounds.length > 0) {
      setTimeout(() => {
        if (!leafletMap.current) return;
        leafletMap.current.invalidateSize();
        leafletMap.current.fitBounds(L.latLngBounds(bounds as L.LatLngExpression[]), {
          padding: [40, 40], maxZoom: 8,
        });
      }, 150);
    }
  }, [regions]);

  return (
    <div className="flex flex-col gap-4" style={{ minHeight: '520px' }}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-lg border border-slate-600/40 bg-slate-800/50 px-3 py-1.5 text-sm text-slate-400 hover:border-orange-500/40 hover:text-orange-400 transition"
        >
          ← Back
        </button>
        <div>
          <h3 className="text-lg font-bold text-slate-200">
            {countryName}
            <span className="ml-2 font-mono text-sm text-slate-500">{iso3}</span>
          </h3>
          <p className="text-xs text-slate-500">ADM1 region-level wildfire risk analysis</p>
        </div>
        {isLoading && (
          <span className="ml-auto flex items-center gap-1.5 text-xs text-orange-400">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse" />
            Scanning regions...
          </span>
        )}
      </div>

      {/* Map — always mounted so Leaflet can initialize */}
      <div className="overflow-hidden rounded-xl border border-slate-700/40" style={{ height: '260px' }}>
        <div ref={mapRef} style={{ height: '100%', width: '100%' }} />
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto rounded-xl border border-slate-700/40 bg-slate-800/30" style={{ minHeight: '180px' }}>
        {isLoading && !(regions && regions.length) ? (
          <div className="flex flex-col gap-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-8 animate-pulse rounded-lg bg-slate-700/30" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex items-center justify-center h-32 text-sm text-red-400">
            Failed to load regions. Try refreshing.
          </div>
        ) : !(regions && regions.length) ? (
          <div className="flex items-center justify-center h-32 text-sm text-slate-500">
            No region data available for {countryName}.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-900/95 backdrop-blur-sm">
              <tr className="border-b border-slate-700/30 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">Region</th>
                <th className="px-3 py-2.5">Band</th>
                <th className="px-3 py-2.5">Score</th>
                <th className="px-3 py-2.5">NDVI</th>
                <th className="px-3 py-2.5">LST °C</th>
                <th className="px-3 py-2.5">Satellite</th>
              </tr>
            </thead>
            <tbody>
              {regions.map(r => (
                <tr key={r.name} className="border-b border-slate-700/15 hover:bg-slate-700/20 transition-colors">
                  <td className="px-3 py-2 font-medium text-slate-200 text-xs">{r.name}</td>
                  <td className="px-3 py-2"><RiskBadge band={r.riskBand} size="sm" /></td>
                  <td className="px-3 py-2 font-mono text-slate-300 text-xs">{r.riskScore.toFixed(3)}</td>
                  <td className="px-3 py-2 text-xs">
                    {r.ndvi != null ? (
                      <span className="flex items-center gap-1">
                        <span className={`font-mono ${r.ndvi < 0.35 ? 'text-red-400' : r.ndvi < 0.55 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {r.ndvi.toFixed(3)}
                        </span>
                        <span className={`text-[10px] ${r.ndviSource === 'Sentinel-2' ? 'text-emerald-500' : 'text-slate-500'}`}>
                          {r.ndviSource === 'Sentinel-2' ? '●' : '~'}
                        </span>
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-400 text-xs">{r.lstMean.toFixed(1)}</td>
                  <td className="px-3 py-2">
                    <span className={`text-xs font-medium ${
                      r.satelliteStatus === 'Live Sentinel-2' ? 'text-emerald-400' :
                      r.satelliteStatus === 'Estimated' ? 'text-amber-400' : 'text-slate-500'
                    }`}>
                      {r.satelliteStatus === 'Live Sentinel-2' ? '● Live' :
                       r.satelliteStatus === 'Estimated' ? '~ Est.' : '○ LST'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
