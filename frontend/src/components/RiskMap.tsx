import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CountryRisk } from '../types/flood';

interface Props {
  countries: CountryRisk[];
  selectedIso3?: string | null;
  onCountryClick?: (iso3: string) => void;
}

function riskColor(score: number): string {
  if (score >= 0.7) return '#ef4444';
  if (score >= 0.55) return '#f97316';
  if (score >= 0.4) return '#f59e0b';
  if (score >= 0.25) return '#22d3ee';
  return '#10b981';
}

export default function RiskMap({ countries, selectedIso3, onCountryClick }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const geoLayer = useRef<L.GeoJSON | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;

    leafletMap.current = L.map(mapRef.current, {
      center: [20, 0],
      zoom: 2,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: true,
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        subdomains: 'abcd',
        maxZoom: 19,
      },
    ).addTo(leafletMap.current);

    // Custom attribution in smaller font
    L.control
      .attribution({ prefix: false })
      .addAttribution(
        '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://osm.org/">OSM</a>',
      )
      .addTo(leafletMap.current);

    return () => {
      leafletMap.current?.remove();
      leafletMap.current = null;
    };
  }, []);

  // Add country markers (circle markers since we're using mock data without geometries)
  useEffect(() => {
    if (!leafletMap.current) return;

    if (geoLayer.current) {
      leafletMap.current.removeLayer(geoLayer.current);
    }

    const markers = L.layerGroup();

    countries.forEach((c) => {
      const color = riskColor(c.riskScore);
      const isSelected = c.iso3 === selectedIso3;
      const radius = isSelected ? 14 : 8 + c.riskScore * 10;

      const circle = L.circleMarker([c.latitude, c.longitude], {
        radius,
        fillColor: color,
        color: isSelected ? '#38bdf8' : color,
        weight: isSelected ? 3 : 1.5,
        opacity: 0.9,
        fillOpacity: isSelected ? 0.7 : 0.5,
      });

      circle.bindTooltip(
        `<div style="font-family: system-ui; font-size: 13px;">
          <strong>${c.name}</strong><br/>
          <span style="color: ${color}; font-weight: 700;">● ${c.riskBand}</span> — 
          <span style="font-family: monospace;">${c.riskScore.toFixed(3)}</span><br/>
          <span style="color: #94a3b8; font-size: 11px;">
            Rain 24h: ${c.rainfall24h.toFixed(1)} mm &nbsp;|&nbsp; 
            Cloud: ${c.cloudCover.toFixed(0)}%
          </span>
        </div>`,
        {
          className: 'risk-tooltip',
          direction: 'top',
          offset: [0, -8],
        },
      );

      circle.on('click', () => {
        onCountryClick?.(c.iso3);
      });

      markers.addLayer(circle);
    });

    markers.addTo(leafletMap.current);
    geoLayer.current = markers as unknown as L.GeoJSON;
  }, [countries, selectedIso3, onCountryClick]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700/40">
      <div ref={mapRef} className="h-[520px] w-full" />
      {/* Legend overlay */}
      <div className="absolute bottom-4 left-4 z-[1000] rounded-xl border border-slate-700/50 bg-slate-900/90 px-4 py-3 backdrop-blur-sm">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Flood Risk
        </div>
        <div className="flex items-center gap-3">
          {[
            { color: '#10b981', label: 'Low' },
            { color: '#22d3ee', label: '' },
            { color: '#f59e0b', label: 'Med' },
            { color: '#f97316', label: '' },
            { color: '#ef4444', label: 'High' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-1">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.label && (
                <span className="text-xs text-slate-400">{item.label}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
