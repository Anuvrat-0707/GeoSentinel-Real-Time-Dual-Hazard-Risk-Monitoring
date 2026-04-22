import { useState } from 'react';
import { useScanStatus } from '../hooks/useScanStatus';
import { useWildfireScan } from '../hooks/useWildfireScan';
import { useQueryClient } from '@tanstack/react-query';
import { triggerRefresh } from '../api/endpoints';
import { triggerWildfireRefresh } from '../api/wildfireEndpoints';
import HazardSelector from './HazardSelector';

interface Props {
  continent?: string;
  activeHazard?: 'flood' | 'wildfire';
  onHazardChange?: (h: 'flood' | 'wildfire') => void;
}

export default function HeroSection({ continent = 'Asia', activeHazard = 'flood', onHazardChange }: Props) {
  const { data: floodScan } = useScanStatus(continent);
  const { data: wfScan } = useWildfireScan(continent);
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const isWildfire = activeHazard === 'wildfire';
  const accent = isWildfire ? 'orange' : 'cyan';

  // Theme tokens
  const glowBg    = isWildfire ? 'rgba(249,115,22,0.08)'  : 'rgba(56,189,248,0.08)';
  const glowBg2   = isWildfire ? 'rgba(239,68,68,0.07)'   : 'rgba(239,68,68,0.06)';
  const scanLine  = isWildfire ? 'via-orange-400/30'       : 'via-cyan-400/30';
  const badgeBorder = isWildfire ? 'border-orange-500/30'  : 'border-cyan-500/30';
  const badgeBg   = isWildfire ? 'bg-orange-500/10'        : 'bg-cyan-500/10';
  const badgeDot  = isWildfire ? 'bg-orange-400'           : 'bg-cyan-400';
  const badgeText = isWildfire ? 'text-orange-400'         : 'text-cyan-400';
  const titleGrad = isWildfire
    ? 'from-orange-400 via-red-400 to-amber-400'
    : 'from-cyan-400 via-blue-400 to-indigo-400';
  const titleGlow = isWildfire
    ? 'drop-shadow-[0_0_20px_rgba(249,115,22,0.25)]'
    : 'drop-shadow-[0_0_20px_rgba(56,189,248,0.2)]';
  const iconBg    = isWildfire ? 'bg-orange-500/10 border-orange-500/20' : 'bg-cyan-500/10 border-cyan-500/20';
  const iconColor = isWildfire ? 'text-orange-400' : 'text-cyan-400';

  async function handleRefresh() {
    setRefreshing(true);
    if (isWildfire) {
      await triggerWildfireRefresh(continent);
      await queryClient.invalidateQueries({ queryKey: ['wildfireCountries'] });
      await queryClient.invalidateQueries({ queryKey: ['wildfireScan'] });
    } else {
      await triggerRefresh(continent);
      await queryClient.invalidateQueries({ queryKey: ['countries'] });
      await queryClient.invalidateQueries({ queryKey: ['scanStatus'] });
    }
    setRefreshing(false);
  }

  const scan = isWildfire ? wfScan : floodScan;
  const lastScan = scan?.timestamp
    ? new Date(scan.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' UTC'
    : '—';

  return (
    <section className="relative overflow-hidden transition-all duration-500">
      {/* Background — shifts with hazard */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950" />
      <div className="absolute inset-0 transition-all duration-700"
        style={{ background: `radial-gradient(ellipse at top left, ${glowBg}, transparent 50%)` }} />
      <div className="absolute inset-0 transition-all duration-700"
        style={{ background: `radial-gradient(ellipse at bottom right, ${glowBg2}, transparent 50%)` }} />

      {/* Scan-line */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className={`scan-line absolute left-0 right-0 h-px bg-gradient-to-r from-transparent ${scanLine} to-transparent`} />
      </div>

      {/* Grid overlay */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(rgba(148,163,184,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }} />

      <div className="relative z-10 mx-auto max-w-7xl px-6 pb-16 pt-12">
        {/* Nav */}
        <div className="mb-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all duration-500 ${iconBg}`}>
              {isWildfire ? (
                <svg className={`h-5 w-5 ${iconColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
                </svg>
              ) : (
                <svg className={`h-5 w-5 ${iconColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-200">FloodSight Atlas</span>
          </div>

          <div className="flex items-center gap-3">
            <HazardSelector active={activeHazard} onChange={onHazardChange} />
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
                refreshing
                  ? `border-${accent}-500/30 bg-${accent}-500/10 text-${accent}-400 cursor-wait`
                  : `border-slate-600/50 bg-slate-800/60 text-slate-300 hover:border-${accent}-500/50 hover:text-${accent}-400 hover:bg-${accent}-500/10`
              }`}
            >
              <svg className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {refreshing ? 'Scanning...' : 'Live Refresh'}
            </button>
          </div>
        </div>

        {/* Hero content */}
        <div className="max-w-3xl">
          {/* Badge */}
          <div className={`mb-5 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 transition-all duration-500 ${badgeBorder} ${badgeBg}`}>
            <span className={`flex h-1.5 w-1.5 rounded-full animate-pulse ${badgeDot}`} />
            <span className={`text-xs font-semibold uppercase tracking-widest ${badgeText}`}>
              {isWildfire ? 'Wildfire Risk Intelligence Platform' : 'Natural Hazard Intelligence Platform'}
            </span>
          </div>

          {/* Title */}
          <h1 className="mb-6 text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-7xl">
            <span className="text-slate-100">{isWildfire ? 'FireWatch' : 'FloodSight'}</span>
            <br />
            <span className={`bg-gradient-to-r ${titleGrad} bg-clip-text text-transparent filter ${titleGlow} transition-all duration-500`}>
              {isWildfire ? 'Sentinel' : 'Atlas'}
            </span>
          </h1>

          {/* Description */}
          <p className="mb-10 max-w-2xl text-lg leading-relaxed text-slate-400 font-medium transition-all duration-300">
            {isWildfire
              ? 'Near real-time wildfire risk intelligence powered by Sentinel-2 NDVI, land surface temperature, and soil moisture data. We rank fire pressure across countries and ADM1 regions to support early warning and decision-making.'
              : 'Near real-time flood intelligence powered by Sentinel-2 satellite imagery, precipitation intensity feeds, and machine learning. We rank flood pressure across countries and ADM1 regions to support monitoring and decision-making.'
            }
          </p>

          {/* Stat pills */}
          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Active Hazard</div>
              <div className={`mt-0.5 text-lg font-bold transition-colors duration-300 ${isWildfire ? 'text-orange-400' : 'text-cyan-400'}`}>
                {isWildfire ? '🔥 Wildfire' : '🌊 Flood'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Last Scan</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-slate-200">{lastScan}</div>
            </div>

            {isWildfire ? (
              <>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Temp Feed</div>
                  <div className="mt-0.5 text-lg font-bold text-slate-200">Open-Meteo</div>
                </div>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Countries</div>
                  <div className="mt-0.5 text-lg font-bold text-orange-400">
                    {wfScan?.countriesScanned ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">High Risk</div>
                  <div className="mt-0.5 text-lg font-bold text-red-400">
                    {wfScan?.highRiskCount ?? '—'}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Rainfall Feed</div>
                  <div className="mt-0.5 text-lg font-bold text-slate-200">
                    {floodScan?.rainfallProvider ?? 'NASA POWER'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Countries</div>
                  <div className="mt-0.5 text-lg font-bold text-cyan-400">
                    {floodScan?.countriesScanned ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/50 bg-slate-800/50 px-5 py-3 backdrop-blur-sm">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">High Risk</div>
                  <div className="mt-0.5 text-lg font-bold text-red-400">
                    {floodScan?.highRiskCount ?? '—'}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
