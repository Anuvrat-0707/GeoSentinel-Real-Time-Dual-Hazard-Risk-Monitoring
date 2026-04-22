import type { HazardType } from '../types/flood';

interface Props {
  active: HazardType;
  onChange?: (h: HazardType) => void;
}

export default function HazardSelector({ active, onChange }: Props) {
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange?.('flood')}
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold tracking-wide transition-all duration-300 ${
          active === 'flood'
            ? 'border-red-500/40 bg-red-500/15 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.15)]'
            : 'border-slate-600/40 bg-slate-800/50 text-slate-400 hover:border-slate-500/60 hover:text-slate-300'
        }`}
      >
        <span className="relative flex h-2.5 w-2.5">
          {active === 'flood' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />}
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
        </span>
        FLOOD
      </button>

      <button
        onClick={() => onChange?.('wildfire')}
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold tracking-wide transition-all duration-300 ${
          active === 'wildfire'
            ? 'border-orange-500/40 bg-orange-500/15 text-orange-400 shadow-[0_0_20px_rgba(249,115,22,0.15)]'
            : 'border-slate-600/40 bg-slate-800/50 text-slate-400 hover:border-orange-500/40 hover:text-orange-300'
        }`}
      >
        <span className="relative flex h-2.5 w-2.5">
          {active === 'wildfire' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />}
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-500" />
        </span>
        WILDFIRE
      </button>
    </div>
  );
}
