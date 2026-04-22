interface Props { activeHazard?: 'flood' | 'wildfire'; }

export default function MethodologySection({ activeHazard = 'flood' }: Props) {
  const isWildfire = activeHazard === 'wildfire';
  const accent = isWildfire ? 'text-orange-400' : 'text-cyan-400';
  const accentDim = isWildfire ? 'text-orange-400/70' : 'text-cyan-400/70';

  return (
    <section className="space-y-6">
      <div className="mb-2">
        <div className={`text-xs font-semibold uppercase tracking-widest ${accent}`}>Methodology</div>
        <h2 className="mt-1 text-2xl font-extrabold text-slate-200">
          How {isWildfire ? 'FireWatch Sentinel' : 'FloodSight Atlas'} Works
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Data + Model */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-6 backdrop-blur-sm">
          <div className={`mb-3 text-xs font-semibold uppercase tracking-widest ${accentDim}`}>Data + Model</div>
          <h3 className="mb-3 text-lg font-bold text-slate-200">
            {isWildfire ? 'Vegetation stress meets heat intelligence' : 'Satellite imagery meets rainfall intelligence'}
          </h3>
          <div className="space-y-3 text-sm leading-relaxed text-slate-400">
            {isWildfire ? (
              <>
                <p>
                  Wildfire risk is estimated by combining live land surface temperature (LST) from
                  Open-Meteo with vegetation dryness (NDVI) from Sentinel-2 B4/B8 bands.
                  Estimated NDVI is derived from soil moisture and evapotranspiration when satellite data is unavailable.
                </p>
                <div className="flex flex-wrap gap-2">
                  {['LST (°C)', 'NDVI', 'Soil Moisture', 'ET₀', 'Sentinel-2 B4', 'Sentinel-2 B8'].map(f => (
                    <span key={f} className="rounded-full border border-slate-600/40 bg-slate-900/60 px-2.5 py-1 font-mono text-xs text-slate-300">{f}</span>
                  ))}
                </div>
                <p>
                  Real ADM1 region boundaries are fetched from <strong className="text-slate-300">geoBoundaries</strong>.
                  LST and estimated NDVI are returned immediately; Sentinel-2 NDVI enrichment runs in the background.
                </p>
              </>
            ) : (
              <>
                <p>
                  The system estimates current flood pressure by combining historical flood training samples
                  with live environmental signals. The ML model is a{' '}
                  <span className="font-mono text-cyan-400">RandomForestClassifier</span> trained on spectral
                  features extracted from Sentinel-2 imagery:
                </p>
                <div className="flex flex-wrap gap-2">
                  {['B3 (Green)', 'B8 (NIR)', 'NDWI', 'b3_b8_ratio', 'b3_minus_b8', 'ndwi_abs', 'ndwi_sq'].map(f => (
                    <span key={f} className="rounded-full border border-slate-600/40 bg-slate-900/60 px-2.5 py-1 font-mono text-xs text-slate-300">{f}</span>
                  ))}
                </div>
                <p>
                  Live inference enriches model predictions with recent precipitation from{' '}
                  <strong className="text-slate-300">NASA POWER</strong> (primary) and{' '}
                  <strong className="text-slate-300">Open-Meteo</strong> (fallback), plus recent Sentinel-2
                  scene discovery through the Earth Search STAC API.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Risk Scoring */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-6 backdrop-blur-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-widest text-red-400/70">Risk Scoring Formula</div>
          <h3 className="mb-3 text-lg font-bold text-slate-200">How scores are calculated</h3>
          <div className="space-y-3 text-sm leading-relaxed text-slate-400">
            {isWildfire ? (
              <>
                <p>The wildfire risk score blends vegetation dryness and heat stress:</p>
                <div className="space-y-2 rounded-xl bg-slate-900/50 p-4 font-mono text-xs text-slate-300">
                  <div><span className="text-orange-400">dryness</span> = clip(1 − NDVI, 0, 1)</div>
                  <div><span className="text-orange-400">heat</span> = clip((LST − 10) / 50, 0, 1)</div>
                  <div><span className="text-orange-400">risk_score</span> = clip(dryness × 0.60 + heat × 0.40, 0, 1)</div>
                </div>
                <div className="rounded-xl border-l-4 border-amber-500/50 bg-amber-500/5 p-3 text-xs">
                  <span className="font-semibold text-amber-400">NDVI thresholds: </span>
                  <span className="text-slate-400">High risk: NDVI &lt; 0.35 + LST &gt; 38°C &nbsp;|&nbsp; Medium: NDVI &lt; 0.55 + LST &gt; 30°C</span>
                </div>
              </>
            ) : (
              <>
                <p>The live risk score blends three signals:</p>
                <div className="space-y-2 rounded-xl bg-slate-900/50 p-4 font-mono text-xs text-slate-300">
                  <div><span className="text-cyan-400">rainfall_signal</span> = clip(rain_24h/60 × 0.55 + rain_72h/140 × 0.45, 0, 1)</div>
                  <div><span className="text-cyan-400">cloud_penalty</span> = 1 − clip(cloud_cover/100, 0, 0.35)</div>
                  <div><span className="text-cyan-400">risk_score</span> = clip((model_prob × 0.72 + rainfall × 0.28) × cloud_penalty, 0, 1)</div>
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-red-400"><span className="h-2.5 w-2.5 rounded-full bg-red-500" />High ≥ 0.70</span>
              <span className="inline-flex items-center gap-1.5 text-amber-400"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Medium ≥ 0.40</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Low &lt; 0.40</span>
            </div>
          </div>
        </div>

        {/* Accuracy */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-6 backdrop-blur-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-widest text-amber-400/70">Data Reliability</div>
          <h3 className="mb-3 text-lg font-bold text-slate-200">Honest accuracy statement</h3>
          <div className="space-y-3 text-sm leading-relaxed text-slate-400">
            <div className="rounded-xl border-l-4 border-amber-500/50 bg-amber-500/5 p-4">
              <div className="mb-1 font-semibold text-amber-400">
                {isWildfire ? 'Estimated NDVI ±0.1 accuracy' : '~85% Validation Accuracy'}
              </div>
              <p className="text-slate-400">
                {isWildfire
                  ? 'NDVI estimated from soil moisture and ET₀ correlates well with vegetation stress. Sentinel-2 live NDVI (when available) is more precise. Both are shown with source labels.'
                  : 'Measured on a held-out stratified split from the training dataset. This is the real measured number, but it is not the same as externally validated real-world flood accuracy.'
                }
              </p>
            </div>
            <p>
              {isWildfire
                ? 'Fire risk varies by season, land cover type, wind conditions, and local topography. Treat this as a monitoring and early-warning tool, not a definitive fire prediction system.'
                : 'Performance may vary by geography, season, cloud cover, rainfall source quality, and flood type. Treat this platform as a decision-support and monitoring system, not as ground-truth flood confirmation.'
              }
            </p>
          </div>
        </div>

        {/* Limitations */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-6 backdrop-blur-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Current Limitations</div>
          <h3 className="mb-3 text-lg font-bold text-slate-200">Where accuracy can differ</h3>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-400">
            {(isWildfire ? [
              'NDVI estimated from soil/ET₀ when Sentinel-2 unavailable (±0.1 accuracy)',
              'LST from 2m air temperature, not true land surface radiometric temperature',
              'Region centroids used, not full spatial extent analysis',
              'No wind speed or fuel moisture data incorporated',
              'Sentinel-2 enrichment runs in background — may take 1-2 minutes',
              'Cloud cover >60% blocks satellite NDVI retrieval',
            ] : [
              'Representative-point sampling, not full spatial extent analysis',
              'No direct ground-truth live flood label feedback loop',
              'Rainfall source resolution is limited',
              'Satellite scenes affected by cloud cover or missing recent acquisitions',
              'Validation is dataset-based, not event-based',
              'Model retrains on startup — no persisted artifact yet',
            ]).map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Data Sources */}
      <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-6 backdrop-blur-sm">
        <div className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Data Sources</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(isWildfire ? [
            { name: 'Sentinel-2 L2A', desc: 'B4/B8 bands for live NDVI via Earth Search STAC', icon: '🛰️' },
            { name: 'Open-Meteo', desc: 'LST, soil moisture, ET₀ for fast estimated NDVI', icon: '🌡️' },
            { name: 'geoBoundaries', desc: 'Real ADM1 region boundaries per country', icon: '🗺️' },
            { name: 'Natural Earth', desc: 'Country polygons and continent classification', icon: '🌍' },
          ] : [
            { name: 'Sentinel-2 L2A', desc: 'Surface reflectance imagery via Earth Search STAC API', icon: '🛰️' },
            { name: 'NASA POWER', desc: 'Hourly precipitation (primary rainfall feed)', icon: '🌧️' },
            { name: 'Open-Meteo', desc: 'Hourly precipitation fallback source', icon: '⛈️' },
            { name: 'Natural Earth + geoBoundaries', desc: 'Country polygons + ADM1 region boundaries', icon: '🗺️' },
          ]).map(src => (
            <div key={src.name} className="rounded-xl border border-slate-700/30 bg-slate-900/40 p-4">
              <div className="mb-2 text-2xl">{src.icon}</div>
              <div className="font-semibold text-slate-300">{src.name}</div>
              <div className="mt-1 text-xs text-slate-500">{src.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
