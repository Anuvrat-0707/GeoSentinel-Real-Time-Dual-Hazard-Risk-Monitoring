import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { WildfireCountryRisk } from '../types/wildfire';

interface Props {
  countries: WildfireCountryRisk[];
  selectedIso3?: string | null;
  onCountryClick?: (iso3: string) => void;
}

function fireColor(score: number): string {
  if (score >= 0.7) return '#ef4444';
  if (score >= 0.55) return '#f97316';
  if (score >= 0.4) return '#f59e0b';
  if (score >= 0.25) return '#fbbf24';
  return '#10b981';
}

export default function WildfireMap({ countries, selectedIso3, onCountryClick }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;
    leafletMap.current = L.map(mapRef.current, { center: [20, 0], zoom: 2, zoomControl: true, attributionControl: false, scrollWheelZoom: true });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19 }).addTo(leafletMap.current);
    return () => { leafletMap.current?.remove(); leafletMap.current = null; };
  }, []);

  useEffect(() => {
    if (!leafletMap.current) return;
    if (layerRef.current) leafletMap.current.removeLayer(layerRef.current);
    const markers = L.layerGroup();
    countries.forEach(c => {
      const color = fireColor(c.riskScore);
      const isSelected = c.iso3 === selectedIso3;
      const circle = L.circleMarker([c.latitude, c.longitude], {
        radius: isSelected ? 14 : 8 + c.riskScore * 10,
        fillColor: color, color: isSelected ? '#fb923c' : color,
        weight: isSelected ? 3 : 1.5, opacity: 0.9, fillOpacity: isSelected ? 0.7 : 0.5,
      });
      circle.bindTooltip(
        `<div style="font-family:system-ui;font-size:13px">
          <strong>${c.name}</strong><br/>
          <span style="color:${color};font-weight:700">● ${c.riskBand}</span> — 
          <span style="font-family:monospace">${c.riskScore.toFixed(3)}</span><br/>
          <span style="color:#94a3b8;font-size:11px">
            NDVI: ${c.ndvi != null ? c.ndvi.toFixed(3) : '—'} &nbsp;|&nbsp; LST: ${c.lstMean.toFixed(1)}°C
          </span>
        </div>`,
        { className: 'risk-tooltip', direction: 'top', offset: [0, -8] }
      );
      circle.on('click', () => onCountryClick?.(c.iso3));
      markers.addLayer(circle);
    });
    markers.addTo(leafletMap.current);
    layerRef.current = markers as unknown as L.LayerGroup;
  }, [countries, selectedIso3, onCountryClick]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700/40">
      <div ref={mapRef} className="h-[520px] w-full" />
      <div className="absolute bottom-4 left-4 z-[1000] rounded-xl border border-slate-700/50 bg-slate-900/90 px-4 py-3 backdrop-blur-sm">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Wildfire Risk</div>
        <div className="flex items-center gap-3">
          {[{ color: '#10b981', label: 'Low' }, { color: '#fbbf24', label: '' }, { color: '#f59e0b', label: 'Med' }, { color: '#f97316', label: '' }, { color: '#ef4444', label: 'High' }].map((item, i) => (
            <div key={i} className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label && <span className="text-xs text-slate-400">{item.label}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
