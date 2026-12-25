import React, { useId } from 'react';
import type { SnakeSoldierId } from '../lib/multiplayer';

export const SOLDIER_PALETTES: Record<
  SnakeSoldierId,
  {
    label: string;
    primary: string;
    highlight: string;
    mid: string;
    dark: string;
    rim: string;
    glow: string;
    text: string;
  }
> = {
  gold: {
    label: 'Gold',
    primary: '#FFD54F',
    highlight: '#FFF6B8',
    mid: '#F59E0B',
    dark: '#7C4A03',
    rim: '#FFE98A',
    glow: 'rgba(255, 213, 79, 0.72)',
    text: '#2B1600',
  },
  crimson: {
    label: 'Crimson',
    primary: '#FB7185',
    highlight: '#FFE4E8',
    mid: '#E11D48',
    dark: '#5B061E',
    rim: '#FDA4AF',
    glow: 'rgba(244, 63, 94, 0.72)',
    text: '#FFF5F7',
  },
  emerald: {
    label: 'Emerald',
    primary: '#34D399',
    highlight: '#D1FAE5',
    mid: '#059669',
    dark: '#023B2B',
    rim: '#6EE7B7',
    glow: 'rgba(16, 185, 129, 0.72)',
    text: '#022319',
  },
  royal: {
    label: 'Royal Blue',
    primary: '#60A5FA',
    highlight: '#DBEAFE',
    mid: '#2563EB',
    dark: '#0F2464',
    rim: '#93C5FD',
    glow: 'rgba(59, 130, 246, 0.72)',
    text: '#F0F7FF',
  },
};

export const SOLDIER_ORDER: SnakeSoldierId[] = ['gold', 'crimson', 'emerald', 'royal'];

interface Soldier3DProps {
  variant: SnakeSoldierId;
  seatNumber?: number;
  active?: boolean;
  hopping?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Glossy 3D chess-pawn / miniature royal soldier token for Snake & Ladder.
 * Uses multi-stop radial/linear gradients, metallic rim highlights, crown crest,
 * and dynamic ground contact shadow that responds during hops.
 */
export function Soldier3D({
  variant,
  seatNumber,
  active = false,
  hopping = false,
  compact = false,
  className = '',
}: Soldier3DProps) {
  const uid = useId().replace(/:/g, '');
  const p = SOLDIER_PALETTES[variant] || SOLDIER_PALETTES.gold;

  const headGradId = `shd_head_${uid}`;
  const bodyGradId = `shd_body_${uid}`;
  const baseGradId = `shd_base_${uid}`;
  const collarGradId = `shd_col_${uid}`;
  const sheenGradId = `shd_sheen_${uid}`;

  return (
    <div
      className={`relative flex items-center justify-center select-none pointer-events-none ${
        compact ? 'w-7 h-9' : 'w-full h-full'
      } ${className}`}
    >
      {/* Active turn pulsing neon floor ring */}
      {active && (
        <span
          className="absolute bottom-[4%] left-1/2 -translate-x-1/2 w-[92%] h-[34%] rounded-full border-2 animate-ping"
          style={{
            borderColor: p.primary,
            boxShadow: `0 0 12px ${p.glow}`,
            animationDuration: '1.4s',
          }}
        />
      )}

      {/* Ground Contact Shadow */}
      <span
        className="absolute bottom-[3%] left-1/2 -translate-x-1/2 rounded-full transition-all duration-150"
        style={{
          width: hopping ? '58%' : '76%',
          height: hopping ? '16%' : '22%',
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0) 78%)',
          filter: 'blur(1px)',
        }}
      />

      {/* Sculpted 3D Miniature Soldier SVG */}
      <svg
        viewBox="0 0 64 80"
        className="relative w-full h-full overflow-visible transition-transform duration-150"
        style={{
          transform: hopping
            ? 'translateY(-18%) scale(1.12)'
            : active
            ? 'translateY(-6%) scale(1.06)'
            : 'translateY(-2%) scale(1)',
          filter: active
            ? `drop-shadow(0 6px 8px rgba(0,0,0,0.75)) drop-shadow(0 0 9px ${p.glow})`
            : 'drop-shadow(0 4px 5px rgba(0,0,0,0.78))',
        }}
        aria-hidden="true"
      >
        <defs>
          {/* Head sphere 3D shading */}
          <radialGradient id={headGradId} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor={p.highlight} />
            <stop offset="30%" stopColor={p.primary} />
            <stop offset="72%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </radialGradient>

          {/* Sculpted pawn torso 3D cylinder shading */}
          <linearGradient id={bodyGradId} x1="12%" y1="0%" x2="88%" y2="0%">
            <stop offset="0%" stopColor={p.dark} />
            <stop offset="22%" stopColor={p.primary} />
            <stop offset="38%" stopColor={p.highlight} stopOpacity="0.92" />
            <stop offset="62%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </linearGradient>

          {/* Pedestal base 3D metallic disk */}
          <linearGradient id={baseGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={p.highlight} />
            <stop offset="26%" stopColor={p.primary} />
            <stop offset="70%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </linearGradient>

          {/* Golden metallic collar band */}
          <linearGradient id={collarGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5E3A02" />
            <stop offset="35%" stopColor="#FFF0A6" />
            <stop offset="55%" stopColor="#F5B82E" />
            <stop offset="100%" stopColor="#4A2B00" />
          </linearGradient>

          {/* Vertical specular sheen strip */}
          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Pedestal bottom thickness skirt */}
        <path
          d="M 10 66 C 10 74, 54 74, 54 66 L 54 62 C 54 70, 10 70, 10 62 Z"
          fill={p.dark}
          stroke="rgba(0,0,0,0.45)"
          strokeWidth="0.9"
        />

        {/* Pedestal lower 3D ellipse */}
        <ellipse
          cx="32"
          cy="62.5"
          rx="22"
          ry="7.5"
          fill={`url(#${baseGradId})`}
          stroke={p.rim}
          strokeWidth="1.2"
        />

        {/* Pedestal inner bevel step */}
        <ellipse
          cx="32"
          cy="59.5"
          rx="16.5"
          ry="5.2"
          fill={`url(#${baseGradId})`}
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="0.8"
        />

        {/* Sculpted armored pawn torso / cloak */}
        <path
          d="M 21 31 C 19 42, 17 51, 15.5 59.5 C 20 63.5, 44 63.5, 48.5 59.5 C 47 51, 45 42, 43 31 Z"
          fill={`url(#${bodyGradId})`}
          stroke={p.dark}
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Subtle chest armor highlight strip */}
        <path
          d="M 25.5 34 C 24.5 42, 23 50, 22.5 57.5 L 27.5 58 C 27.5 50, 28 42, 28.5 34 Z"
          fill={`url(#${sheenGradId})`}
          opacity="0.52"
        />

        {/* Shield / number emblem on torso */}
        {seatNumber !== undefined && (
          <>
            <circle cx="32" cy="48.5" r="7.2" fill="rgba(10,10,16,0.42)" stroke={p.rim} strokeWidth="0.9" />
            <text
              x="32"
              y="52"
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              fill="#FFFFFF"
            >
              {seatNumber}
            </text>
          </>
        )}

        {/* Metallic Royal Collar Ring */}
        <ellipse
          cx="32"
          cy="31"
          rx="13.5"
          ry="4.2"
          fill={`url(#${collarGradId})`}
          stroke="#4A2B00"
          strokeWidth="0.8"
        />
        <ellipse cx="32" cy="29.8" rx="11.5" ry="2.6" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" />

        {/* Glossy 3D Soldier Helmet / Head Sphere */}
        <circle
          cx="32"
          cy="19"
          r="12.2"
          fill={`url(#${headGradId})`}
          stroke={p.rim}
          strokeWidth="1"
        />

        {/* Specular upper-left window glint */}
        <ellipse
          cx="27.2"
          cy="13.8"
          rx="4.3"
          ry="2.6"
          transform="rotate(-28 27.2 13.8)"
          fill="#FFFFFF"
          opacity="0.86"
        />
        <circle cx="24.2" cy="18.2" r="1.2" fill="#FFFFFF" opacity="0.55" />

        {/* Royal Soldier Crown Crest on Helmet */}
        <path
          d="M 24.5 9.2 L 26.2 3.5 L 30 7.2 L 32 1.8 L 34 7.2 L 37.8 3.5 L 39.5 9.2 C 36.2 10.6, 27.8 10.6, 24.5 9.2 Z"
          fill={`url(#${collarGradId})`}
          stroke="#5E3A02"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="2.1" r="1.2" fill="#FFF7C2" />
      </svg>
    </div>
  );
}
