import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { getCityCoords, getProvinceShort } from '../pakistan';
import { SPORT_THEME, type SportType } from '../types';

export interface MapPinItem {
  id: string;
  title: string;
  subtitle: string;
  area: string;
  city?: string;
  province?: string;
  sport: SportType;
  priceLabel: string;
  badge?: string;
}

interface PakistanMapProps {
  pins: MapPinItem[];
  onSelectPin?: (id: string) => void;
  compact?: boolean;
  label?: string;
}

const REGION_LABELS = [
  { text: 'GB', x: 642, y: 88, color: '#C6F135' },
  { text: 'KPK', x: 470, y: 185, color: '#FF5C8A' },
  { text: 'AJK', x: 660, y: 215, color: '#A78BFA' },
  { text: 'ICT', x: 562, y: 218, color: '#00E58F' },
  { text: 'PUNJAB', x: 585, y: 425, color: '#FFB020' },
  { text: 'BALOCHISTAN', x: 245, y: 555, color: '#FF7A2F' },
  { text: 'SINDH', x: 430, y: 615, color: '#00D4FF' },
];

export function PakistanMap({
  pins,
  onSelectPin,
  compact = false,
  label,
}: PakistanMapProps) {
  const [activeId, setActiveId] = useState<string | null>(pins[0]?.id || null);
  const activePin = pins.find((p) => p.id === activeId) || pins[0] || null;

  return (
    <div className="space-y-3">
      <div
        className={`relative w-full rounded-2xl border border-[#22322C] bg-[#0B1210] overflow-hidden ${
          compact ? 'h-[200px]' : 'h-[360px] md:h-[420px]'
        }`}
      >
        <svg
          viewBox="60 20 720 740"
          className="w-full h-full"
          role="img"
          aria-label={label || 'Pakistan sports map'}
        >
          <defs>
            <radialGradient id="pkGlow" cx="52%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#00E58F" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#0B1210" stopOpacity="0" />
            </radialGradient>
            <pattern id="pkGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#15211D"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect x="60" y="20" width="720" height="740" fill="url(#pkGrid)" />
          <rect x="60" y="20" width="720" height="740" fill="url(#pkGlow)" />

          {/* Stylized Pakistan silhouette */}
          <path
            d="M 555 45 L 660 40 L 740 105 L 710 175 L 650 225 L 685 280 L 685 375 L 610 470 L 560 560 L 490 610 L 455 685 L 390 720 L 315 708 L 265 695 L 185 700 L 120 692 L 105 620 L 145 535 L 195 470 L 220 390 L 305 340 L 365 270 L 420 200 L 465 135 L 510 95 Z"
            fill="#121E1A"
            stroke="#294038"
            strokeWidth="2.5"
          />

          {/* Subtle province divider guides */}
          <path
            d="M 415 260 L 535 280 L 645 270"
            fill="none"
            stroke="#1F322B"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path
            d="M 355 470 L 490 480 L 540 545"
            fill="none"
            stroke="#1F322B"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path
            d="M 310 345 L 390 475 L 315 690"
            fill="none"
            stroke="#1F322B"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path
            d="M 520 120 L 605 160 L 680 185"
            fill="none"
            stroke="#1F322B"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />

          {/* Province labels */}
          {!compact &&
            REGION_LABELS.map((reg) => (
              <text
                key={reg.text}
                x={reg.x}
                y={reg.y}
                textAnchor="middle"
                fill={reg.color}
                fillOpacity="0.42"
                fontSize="14"
                fontWeight="800"
                letterSpacing="2"
              >
                {reg.text}
              </text>
            ))}

          {/* Clickable venue/city pins */}
          {pins.map((pin) => {
            const theme = SPORT_THEME[pin.sport];
            const coords = getCityCoords(pin.city || 'Islamabad', pin.area);
            const isSelected = activePin?.id === pin.id;
            return (
              <g
                key={pin.id}
                transform={`translate(${coords.x}, ${coords.y})`}
                onClick={() => setActiveId(pin.id)}
                className="cursor-pointer"
              >
                <circle
                  r={isSelected ? 22 : 13}
                  fill={theme.color}
                  fillOpacity={isSelected ? 0.25 : 0.14}
                />
                <circle
                  r={isSelected ? 10 : 7}
                  fill={theme.color}
                  stroke="#090D0C"
                  strokeWidth="2.5"
                />
              </g>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#090D0C]/80 border border-[#22322C] text-[11px] font-bold text-[#B8C7C1]">
          {label || `Pakistan · ${pins.length} ${pins.length === 1 ? 'location' : 'locations'}`}
        </div>
      </div>

      {!compact && activePin && (
        <div
          className="rounded-2xl border bg-[#111816] p-4 flex items-center justify-between gap-4"
          style={{ borderColor: SPORT_THEME[activePin.sport].border }}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-extrabold uppercase tracking-wider"
                style={{ color: SPORT_THEME[activePin.sport].color }}
              >
                {activePin.sport}
              </span>
              {activePin.badge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#FF5C8A]/20 text-[#FF5C8A]">
                  {activePin.badge}
                </span>
              )}
            </div>
            <p className="font-bold text-sm md:text-base text-[#F2F6F4] truncate">
              {activePin.title}
            </p>
            <p className="text-xs text-[#9EB0A8] flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#00E58F] shrink-0" />
              {activePin.subtitle}
              {activePin.city ? ` · ${activePin.city}` : ''}
              {activePin.province ? `, ${getProvinceShort(activePin.province)}` : ''}
            </p>
          </div>
          <div className="text-right shrink-0 space-y-1.5">
            <p className="font-display font-extrabold text-sm text-[#F2F6F4] tabular-nums">
              {activePin.priceLabel}
            </p>
            <div className="flex items-center justify-end gap-1.5">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${activePin.title} ${activePin.area} ${activePin.city || ''} ${activePin.province || 'Pakistan'}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-2.5 rounded-xl bg-[#192521] border border-[#2A3D36] text-[#CBD6D2] text-xs font-bold inline-flex items-center gap-1 hover:text-[#F2F6F4]"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Maps</span>
              </a>
              {onSelectPin && (
                <button
                  type="button"
                  onClick={() => onSelectPin(activePin.id)}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#00E58F] text-[#052217] text-xs font-extrabold cursor-pointer hover:brightness-105"
                >
                  View
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
