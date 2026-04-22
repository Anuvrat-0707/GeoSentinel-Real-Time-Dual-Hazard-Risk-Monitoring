import { useMemo } from 'react';
import { useWildfireScan } from '../hooks/useWildfireScan';
import type { WildfireCountryRisk } from '../types/wildfire';

interface Props {
  countries?: WildfireCountryRisk[];
  continent?: string;
}

const accentMap = {
  red:     'from-red-500/10 to-transparent border-red-500/20 text-red-400',
  amber:   'from-amber-500/10 to-transparent border-amber-500/20 text-amber-400',
  emerald: 'from-emerald-500/10 to-transparent border-emerald-500/20 text-emerald-400',
  orange:  'from-orange-500/10 to-transparent border-orange-500/20 text-orange-400',
  slate:   'from-slate-700/20 to-transparent border-slate-600/30 text-slate-300',
};

function StatCard({ label, value, subtitle, accent = 'slate' }: {
  label: string; value: string | number; subtitle?: string;
  accent?: keyof typeof accentMap;
}) {
  const a = accentMap[accent];
  return (
    <div className={`group rounded-2xl border bg-gradient-to-br backdrop-blur-md ${a} p-5 transition-all duration-300 hover:scale-[1.03] hover:-translate-y-1`}>
      <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-500">{label}</div>
      <div className={`mt-2 text-3xl font-black tabular-nums tracking-tight ${a.split(' ').pop()}`}>{value}</div>
      {subtitle && <div className="mt-2 text-xs font-semibold text-slate-500">{subtitle}</div>}
    </div>
  );
}

export default function WildfireSummaryCards({ countries = [], continent = 'Asia' }: Props) {
  const { data: scan, isLoading } = useWildfireScan(continent);

  const stats = useMemo(() => {
    if (scan && scan.countriesScanned > 0) return scan;
    if (countries.length === 0) return null;
    const high   = countries.filter(c => c.riskBand === 'High').length;
    const medium = countries.filter(c => c.riskBand === 'Medium').length;
    const low    = countries.filter(c => c.riskBand === 'Low').length;
    const avg    = countries.reduce((s, c) => s + c.riskScore, 0) / countries.length;
    const top    = [...countries].sort((a, b) => b.riskScore - a.riskScore)[0];
    return { countriesScanned: countries.length, highRiskCount: high, mediumRiskCount: medium, lowRiskCount: low, averageRisk: avg, topCountry: top?.name ?? 'N/A' };
  }, [scan, countries]);

  if (isLoading && !stats) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-700/30 bg-slate-800/40" />
        ))}
      </div>
    );
  }
  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard label="Countries Scanned" value={stats.countriesScanned} subtitle="Wildfire scan" accent="orange" />
      <StatCard label="High Risk"    value={stats.highRiskCount}   subtitle="NDVI < 0.35, LST > 38°C" accent="red" />
      <StatCard label="Medium Risk"  value={stats.mediumRiskCount} subtitle="NDVI < 0.55, LST > 30°C" accent="amber" />
      <StatCard label="Low Risk"     value={stats.lowRiskCount}    subtitle="Conditions normal"        accent="emerald" />
      <StatCard label="Avg. Fire Pressure" value={`${(stats.averageRisk * 100).toFixed(1)}%`} subtitle={`Top: ${stats.topCountry}`} accent="slate" />
    </div>
  );
}
