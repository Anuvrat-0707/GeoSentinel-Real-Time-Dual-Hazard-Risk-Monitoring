import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import RiskBadge from './RiskBadge';
import { useRegions } from '../hooks/useRegions';

interface Props {
  iso3: string;
  countryName: string;
  onBack?: () => void;
}

function riskColor(score: number): string {
  if (score >= 0.7) return '#ef4444';
  if (score >= 0.55) return '#f97316';
  if (score >= 0.4) return '#f59e0b';
  if (score >= 0.25) return '#22d3ee';
  return '#10b981';
}

export default function RegionDrilldown({ iso3, countryName, onBack }: Props) {
  const { data: regions, isLoading } = useRegions(iso3);
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current) return;

    if (leafletMap.current) {
      leafletMap.current.remove();
      leafletMap.current = null;
    }

    leafletMap.current = L.map(mapRef.current, {
      center: [20, 78],
      zoom: 4,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      { subdomains: 'abcd', maxZoom: 19 },
    ).addTo(leafletMap.current);

    return () => {
      leafletMap.current?.remove();
      leafletMap.current = null;
    };
  }, [iso3]);

  // Add region markers
  useEffect(() => {
    if (!leafletMap.current || !regions?.length) return;

    if (markersRef.current) {
      leafletMap.current.removeLayer(markersRef.current);
    }

    const markers = L.layerGroup();
    const bounds: L.LatLngExpression[] = [];

    regions.forEach((r) => {
      bounds.push([r.latitude, r.longitude]);
      const color = riskColor(r.riskScore);

      const circle = L.circleMarker([r.latitude, r.longitude], {
        radius: 10 + r.riskScore * 8,
        fillColor: color,
        color,
        weight: 2,
        opacity: 0.9,
        fillOpacity: 0.5,
      });

      circle.bindTooltip(
        `<div style="font-family: system-ui; font-size: 13px;">
          <strong>${r.name}</strong><br/>
          <span style="color: ${color}; font-weight: 700;">● ${r.riskBand}</span> — 
          <span style="font-family: monospace;">${r.riskScore.toFixed(3)}</span><br/>
          <span style="color: #94a3b8; font-size: 11px;">
            Rain 24h: ${r.rainfall24h.toFixed(1)} mm
          </span>
        </div>`,
        { direction: 'top', offset: [0, -8] },
      );

      markers.addLayer(circle);
    });

    markers.addTo(leafletMap.current);
    markersRef.current = markers;

    if (bounds.length > 0) {
      leafletMap.current.fitBounds(L.latLngBounds(bounds), {
        padding: [50, 50],
        maxZoom: 7,
      });
    }
  }, [regions]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-700/30" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-700/20" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-700/20" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-lg border border-slate-600/40 bg-slate-800/50 px-3 py-1.5 text-sm text-slate-400 transition hover:border-cyan-500/40 hover:text-cyan-400"
        >
          ← Back
        </button>
        <div>
          <h3 className="text-xl font-bold text-slate-200">
            {countryName}
            <span className="ml-2 font-mono text-sm text-slate-500">{iso3}</span>
          </h3>
          <p className="text-sm text-slate-500">
            ADM1 region-level flood risk analysis
          </p>
        </div>
      </div>

      {/* Region Map */}
      <div className="overflow-hidden rounded-2xl border border-slate-700/40">
        <div ref={mapRef} className="h-[400px] w-full" />
      </div>

      {/* Region Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-700/40 bg-slate-800/30">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/30 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Region</th>
              <th className="px-4 py-3">Risk Band</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Model Prob.</th>
              <th className="px-4 py-3">Rain 24h</th>
              <th className="px-4 py-3">Rain 72h</th>
              <th className="px-4 py-3">Satellite</th>
              <th className="px-4 py-3">Reliability</th>
            </tr>
          </thead>
          <tbody>
            {regions?.map((r) => (
              <tr
                key={r.name}
                className="border-b border-slate-700/15 transition-colors hover:bg-slate-700/20"
              >
                <td className="px-4 py-3 font-medium text-slate-200">
                  {r.name}
                </td>
                <td className="px-4 py-3">
                  <RiskBadge band={r.riskBand} size="sm" />
                </td>
                <td className="px-4 py-3 font-mono text-slate-300">
                  {r.riskScore.toFixed(3)}
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {r.modelProbability.toFixed(3)}
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {r.rainfall24h.toFixed(1)} mm
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {r.rainfall72h.toFixed(1)} mm
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium ${
                      r.satelliteStatus === 'Live Sentinel-2'
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {r.satelliteStatus === 'Live Sentinel-2'
                      ? '● Live'
                      : '○ Metadata'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs ${
                      r.dataReliability === 'High'
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {r.dataReliability}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
