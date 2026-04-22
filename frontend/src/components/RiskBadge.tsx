import type { RiskBand } from '../types/flood';

interface Props {
  band: RiskBand;
  size?: 'sm' | 'md';
}

const colors: Record<RiskBand, string> = {
  High: 'bg-red-500/20 text-red-400 border-red-500/30',
  Medium: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  Low: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
};

const dots: Record<RiskBand, string> = {
  High: 'bg-red-400',
  Medium: 'bg-amber-400',
  Low: 'bg-emerald-400',
};

export default function RiskBadge({ band, size = 'md' }: Props) {
  const sizeClasses =
    size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${colors[band]} ${sizeClasses}`}
    >
      <span
        className={`inline-block h-2 w-2 rounded-full ${dots[band]} ${band === 'High' ? 'animate-pulse' : ''}`}
      />
      {band}
    </span>
  );
}
