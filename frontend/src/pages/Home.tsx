import { useState, useCallback } from 'react';
import type { Continent, HazardType } from '../types/flood';
import HeroSection from '../components/HeroSection';
import ScanSummaryCards from '../components/ScanSummaryCards';
import RiskTable from '../components/RiskTable';
import RiskMap from '../components/RiskMap';
import RegionDrilldown from '../components/RegionDrilldown';
import MethodologySection from '../components/MethodologySection';
import WildfireSummaryCards from '../components/WildfireSummaryCards';
import WildfireTable from '../components/WildfireTable';
import WildfireMap from '../components/WildfireMap';
import WildfireRegionDrilldown from '../components/WildfireRegionDrilldown';
import { useCountries } from '../hooks/useCountries';
import { useWildfireCountries } from '../hooks/useWildfireCountries';

type Tab = 'dashboard' | 'geospatial' | 'methodology';

export default function Home() {
  const [activeHazard, setActiveHazard] = useState<HazardType>('flood');
  const [continent, setContinent] = useState<Continent | 'All'>('Asia');
  const [selectedIso3, setSelectedIso3] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // Flood data
  const { data: countries, isLoading: floodLoading } = useCountries(continent);
  const selectedCountry = countries?.find(c => c.iso3 === selectedIso3);

  // Wildfire data
  const { data: wfCountries, isLoading: wfLoading } = useWildfireCountries(continent);
  const selectedWfCountry = wfCountries?.find(c => c.iso3 === selectedIso3);

  // Derive country name for drilldown — fall back to iso3 if data not yet loaded
  const selectedWfName = selectedWfCountry?.name ?? selectedIso3 ?? '';

  const isLoading = activeHazard === 'flood' ? floodLoading : wfLoading;

  const handleCountryClick = useCallback((iso3: string) => {
    setSelectedIso3(prev => prev === iso3 ? null : iso3);
    setActiveTab('geospatial');
  }, []);

  function handleHazardChange(h: HazardType) {
    setActiveHazard(h);
    setSelectedIso3(null);
    setActiveTab('dashboard');
  }

  const tabActiveClass = activeHazard === 'flood'
    ? 'text-cyan-400 border-cyan-500/50 bg-cyan-500/10 shadow-[0_0_20px_rgba(6,182,212,0.15)]'
    : 'text-orange-400 border-orange-500/50 bg-orange-500/10 shadow-[0_0_20px_rgba(249,115,22,0.15)]';

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-200">
      <HeroSection continent={continent} activeHazard={activeHazard} onHazardChange={handleHazardChange} />

      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* Tab Navigation */}
        <div className="mb-8 flex justify-center">
          <div className="inline-flex rounded-full border border-slate-700/50 bg-slate-900/50 p-1.5 backdrop-blur-md shadow-[0_0_15px_rgba(0,0,0,0.5)]">
            {[
              { id: 'dashboard', label: 'Situation Room' },
              { id: 'geospatial', label: 'Geospatial Intel' },
              { id: 'methodology', label: 'Methodology' },
            ].map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id as Tab)}
                  className={`relative flex items-center rounded-full px-6 py-2.5 text-sm font-semibold tracking-wide transition-all duration-300 ${isActive ? (activeHazard === 'flood' ? 'text-cyan-400' : 'text-orange-400') : 'text-slate-500 hover:text-slate-300'}`}>
                  {isActive && <span className={`absolute inset-0 rounded-full border ${tabActiveClass}`} style={{ zIndex: 0 }} />}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative">
          {/* ── Situation Room ── */}
          {activeTab === 'dashboard' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
              <section>
                {activeHazard === 'flood'
                  ? <ScanSummaryCards countries={countries ?? []} continent={continent} />
                  : <WildfireSummaryCards countries={wfCountries ?? []} continent={continent} />
                }
              </section>

              <section className="rounded-2xl border border-slate-700/40 bg-slate-900/40 p-1 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                <div className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${activeHazard === 'flood' ? 'via-cyan-500/50' : 'via-orange-500/50'} to-transparent`} />
                <div className="mb-4 px-4 pt-4">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-2.5 w-2.5 rounded-full animate-pulse ${activeHazard === 'flood' ? 'bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.8)]' : 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]'}`} />
                    <h2 className="text-xl font-extrabold text-slate-100 tracking-tight">
                      Live {activeHazard === 'flood' ? 'Flood' : 'Wildfire'} Risk Intelligence
                    </h2>
                  </div>
                  <p className="mt-1 ml-5.5 text-sm text-slate-500">Select any country row to drill into subnational ADM1 regions.</p>
                </div>
                {isLoading ? (
                  <div className="h-96 mx-4 mb-4 animate-pulse rounded-xl bg-slate-800/50 border border-slate-700/30" />
                ) : (
                  <div className="px-2 pb-2">
                    {activeHazard === 'flood'
                      ? <RiskTable countries={countries ?? []} onCountryClick={handleCountryClick} selectedIso3={selectedIso3} continent={continent} onContinentChange={setContinent} />
                      : <WildfireTable countries={wfCountries ?? []} onCountryClick={handleCountryClick} selectedIso3={selectedIso3} continent={continent} onContinentChange={setContinent} />
                    }
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ── Geospatial Intel ── */}
          {activeTab === 'geospatial' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="rounded-2xl border border-slate-700/40 bg-slate-900/40 p-4 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                <div className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${activeHazard === 'flood' ? 'via-indigo-500/50' : 'via-orange-500/50'} to-transparent`} />
                <div className="mb-6 flex justify-between items-end">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className={`flex h-2.5 w-2.5 rounded-full ${activeHazard === 'flood' ? 'bg-indigo-500' : 'bg-orange-500'}`} />
                      <h2 className="text-xl font-extrabold text-slate-100 tracking-tight">
                        Global {activeHazard === 'flood' ? 'Flood' : 'Wildfire'} Risk Map
                      </h2>
                    </div>
                    <p className="mt-1 ml-5.5 text-sm text-slate-500">Circle size and color indicate relative risk pressure. Click to drill down.</p>
                  </div>
                  {selectedIso3 && (
                    <button onClick={() => setSelectedIso3(null)} className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition">
                      Clear Selection ✕
                    </button>
                  )}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-xl overflow-hidden border border-slate-700/50">
                    {isLoading ? (
                      <div className="h-[520px] animate-pulse bg-slate-800/50" />
                    ) : activeHazard === 'flood' ? (
                      <RiskMap countries={countries ?? []} selectedIso3={selectedIso3} onCountryClick={iso => setSelectedIso3(iso)} />
                    ) : (
                      <WildfireMap countries={wfCountries ?? []} selectedIso3={selectedIso3} onCountryClick={iso => setSelectedIso3(iso)} />
                    )}
                  </div>

                  <div className="h-full min-h-[520px]">
                    {selectedIso3 ? (
                      <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4" style={{ minHeight: '520px' }}>
                        {activeHazard === 'flood'
                          ? <RegionDrilldown iso3={selectedIso3} countryName={selectedCountry?.name ?? selectedIso3} onBack={() => setSelectedIso3(null)} />
                          : <WildfireRegionDrilldown iso3={selectedIso3} countryName={selectedWfName} onBack={() => setSelectedIso3(null)} />
                        }
                      </div>
                    ) : (
                      <div className="flex h-[520px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/50 bg-slate-800/20">
                        <div className="mb-4 text-5xl opacity-20">{activeHazard === 'flood' ? '🌍' : '🔥'}</div>
                        <div className="text-lg font-bold tracking-wide text-slate-500 uppercase">Target Required</div>
                        <p className="mt-2 max-w-xs text-center text-sm text-slate-600">Select a country to activate the subnational analysis grid.</p>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ── Methodology ── */}
          {activeTab === 'methodology' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="rounded-2xl border border-slate-700/40 bg-slate-900/40 p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />
                <MethodologySection activeHazard={activeHazard} />
              </section>
            </div>
          )}
        </div>

        <footer className="mt-16 border-t border-slate-800/80 pt-8 pb-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <span className="text-sm font-bold tracking-wide text-slate-400">FloodSight Atlas</span>
            <div className="text-xs text-slate-600 flex items-center gap-3">
              <span>Decision-support system</span>
              <span className="h-1 w-1 rounded-full bg-slate-700" />
              <span>Not ground-truth confirmation</span>
              <span className="h-1 w-1 rounded-full bg-slate-700" />
              <span>Model accuracy ~85-99%</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
