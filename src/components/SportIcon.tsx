import {
  CircleDot,
  Flame,
  Hexagon,
  Orbit,
  Target,
  Wind,
} from 'lucide-react';
import { SPORT_THEME, type SportType } from '../types';

export function SportIcon({
  sport,
  className = 'w-4 h-4',
}: {
  sport: SportType;
  className?: string;
}) {
  switch (sport) {
    case 'Futsal':
      return <Hexagon className={className} strokeWidth={2.2} />;
    case 'Cricket':
      return <Flame className={className} strokeWidth={2.2} />;
    case 'Padel':
      return <Target className={className} strokeWidth={2.2} />;
    case 'Badminton':
      return <Wind className={className} strokeWidth={2.2} />;
    case 'Basketball':
      return <Orbit className={className} strokeWidth={2.2} />;
    case 'Tennis':
      return <CircleDot className={className} strokeWidth={2.2} />;
  }
}

export function SportTag({
  sport,
  compact = false,
}: {
  sport: SportType;
  compact?: boolean;
}) {
  const theme = SPORT_THEME[sport];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{
        backgroundColor: theme.bgSoft,
        color: theme.color,
        border: `1px solid ${theme.border}`,
      }}
    >
      <SportIcon sport={sport} className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>{sport}</span>
    </span>
  );
}
