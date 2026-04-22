import { useState, useMemo } from 'react';
import type { CountryRisk, Continent } from '../types/flood';
import RiskBadge from './RiskBadge';

interface Props {
  countries: CountryRisk[];
  onCountryClick?: (iso3: string) => void;
  selectedIso3?: string | null;
  continent: Continent | 'All';
  onContinentChange: (continent: Continent | 'All') => void;
}

type SortKey = 'name' | 'riskScore' | 'rainfall24h' | 'rainfall72h' | 'cloudCover';
type SortDir = 'asc' | 'desc';

const CONTINENTS: Continent[] = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Oceania',
];

export default function RiskTable({
  countries,
  onCountryClick,
  selectedIso3,
  continent,
  onContinentChange,
}: Props) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('riskScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const filtered = useMemo(() => {
    let list = countries;
    if (continent !== 'All') {
      list = list.filter((c) => c.continent === continent);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q));
    }
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string')
        return av.localeCompare(bv) * dir;
      return ((av as number) - (bv as number)) * dir;
    });
  }, [countries, continent, search, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <span className="ml-1 text-slate-600">⇅</span>;
    return (
      <span className="ml-1 text-cyan-400">
        {sortDir === 'asc' ? '↑' : '↓'}
      </span>
    );
  }

  return (
    <div className="rounded-xl bg-slate-900/40 backdrop-blur-md">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-700/50 p-4 sm:flex-row sm:items-center sm:justify-between bg-slate-800/20">
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-slate-600/50 bg-slate-800/80 px-2 py-1 text-xs font-mono font-medium text-slate-400 shadow-inner">
            {filtered.length} targets locked
          </span>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search target..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-48 rounded-lg border border-slate-600/40 bg-slate-950/60 px-3 py-1.5 pl-8 text-sm text-slate-300 placeholder-slate-500 font-mono outline-none transition focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/30"
            />
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs text-opacity-70">
              🔍
            </span>
          </div>
          <select
            value={continent}
            onChange={(e) =>
              onContinentChange(e.target.value as Continent | 'All')
            }
            className="rounded-lg border border-slate-600/40 bg-slate-950/60 px-3 py-1.5 text-base text-slate-200 font-medium outline-none transition focus:border-cyan-500/60 cursor-pointer"
          >
            <option value="All">Global Scan</option>
            {CONTINENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/30 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th
                className="cursor-pointer px-4 py-3 hover:text-slate-300"
                onClick={() => toggleSort('name')}
              >
                Country <SortIcon col="name" />
              </th>
              <th className="px-4 py-3">Risk Band</th>
              <th
                className="cursor-pointer px-4 py-3 hover:text-slate-300"
                onClick={() => toggleSort('riskScore')}
              >
                Score <SortIcon col="riskScore" />
              </th>
              <th
                className="cursor-pointer px-4 py-3 hover:text-slate-300"
                onClick={() => toggleSort('rainfall24h')}
              >
                Rain 24h <SortIcon col="rainfall24h" />
              </th>
              <th
                className="cursor-pointer px-4 py-3 hover:text-slate-300"
                onClick={() => toggleSort('rainfall72h')}
              >
                Rain 72h <SortIcon col="rainfall72h" />
              </th>
              <th
                className="cursor-pointer px-4 py-3 hover:text-slate-300"
                onClick={() => toggleSort('cloudCover')}
              >
                Cloud % <SortIcon col="cloudCover" />
              </th>
              <th className="px-4 py-3">Satellite</th>
              <th className="px-4 py-3">Source</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr
                key={c.iso3}
                onClick={() => onCountryClick?.(c.iso3)}
                className={`cursor-pointer border-b border-slate-800 transition-colors duration-200 hover:bg-slate-800/60 group ${
                  selectedIso3 === c.iso3
                    ? 'bg-cyan-500/10 border-l-2 border-l-cyan-400 shadow-[inset_2px_0_10px_rgba(6,182,212,0.1)]'
                    : 'border-l-2 border-l-transparent'
                }`}
              >
                <td className="px-4 py-3 font-medium text-slate-200 group-hover:text-white transition-colors">
                  {c.name}
                </td>
                <td className="px-4 py-3">
                  <RiskBadge band={c.riskBand} size="sm" />
                </td>
                <td className="px-4 py-3 font-mono text-slate-300">
                  {c.riskScore.toFixed(3)}
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {c.rainfall24h.toFixed(1)} mm
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {c.rainfall72h.toFixed(1)} mm
                </td>
                <td className="px-4 py-3 font-mono text-slate-400">
                  {c.cloudCover.toFixed(0)}%
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium ${
                      c.satelliteStatus === 'Live Sentinel-2'
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {c.satelliteStatus === 'Live Sentinel-2' ? '● Live' : '○ Metadata'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {c.rainSource}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-6 border-t border-slate-700/30 px-4 py-3">
        <span className="text-xs font-medium text-slate-500">Risk Bands:</span>
        <span className="text-xs text-red-400">High ≥ 0.70</span>
        <span className="text-xs text-amber-400">Medium ≥ 0.40</span>
        <span className="text-xs text-emerald-400">Low &lt; 0.40</span>
      </div>
    </div>
  );
}
