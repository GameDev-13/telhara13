import React, { useId } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

interface ChessPiece3DProps {
  type: PieceSymbol;
  color: Color;
  selected?: boolean;
  compact?: boolean;
}

export function ChessPiece3D({ type, color, selected = false, compact = false }: ChessPiece3DProps) {
  const uid = useId().replace(/:/g, '');
  const isWhite = color === 'w';

  // Sculpted Ivory Cream (White) & Glossy Charcoal Obsidian (Black) 3D Staunton styling
  const bodyId = `cp-body-${uid}`;
  const rimId = `cp-rim-${uid}`;
  const shineId = `cp-shine-${uid}`;
  const baseGradId = `cp-base-${uid}`;

  const stopHi = isWhite ? '#fffaf0' : '#707078';
  const stopMid = isWhite ? '#dcc69e' : '#252529';
  const stopDeep = isWhite ? '#8b714a' : '#09090b';
  const strokeCol = isWhite ? '#695130' : '#030304';
  const collarCol = isWhite ? '#f2e4c7' : '#404046';

  return (
    <div
      className={`relative flex items-end justify-center select-none pointer-events-none transition-transform duration-150 ${
        compact ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-[92%] h-[106%] -translate-y-[8%]'
      } ${selected ? '-translate-y-[20%] scale-110 z-10' : ''}`}
      style={{
        filter: selected
          ? 'drop-shadow(8px 14px 7px rgba(0,0,0,0.72)) drop-shadow(0 0 12px rgba(255,213,79,0.9))'
          : compact
          ? 'drop-shadow(1px 2px 2px rgba(0,0,0,0.62))'
          : 'drop-shadow(5px 9px 5px rgba(0,0,0,0.66)) drop-shadow(1px 2px 1.5px rgba(0,0,0,0.52))',
      }}
    >
      <svg viewBox="0 0 64 80" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={bodyId} x1="0%" y1="0%" x2="100%" y2="12%">
            <stop offset="0%" stopColor={stopDeep} />
            <stop offset="18%" stopColor={stopHi} />
            <stop offset="46%" stopColor={stopMid} />
            <stop offset="78%" stopColor={stopDeep} />
            <stop offset="100%" stopColor={isWhite ? '#d5be97' : '#3d3d45'} />
          </linearGradient>
          <linearGradient id={baseGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={stopHi} />
            <stop offset="48%" stopColor={stopMid} />
            <stop offset="100%" stopColor={stopDeep} />
          </linearGradient>
          <linearGradient id={rimId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={stopHi} />
            <stop offset="100%" stopColor={stopDeep} />
          </linearGradient>
          <radialGradient id={shineId} cx="32%" cy="22%" r="60%">
            <stop offset="0%" stopColor={isWhite ? '#ffffff' : '#c0c0cc'} stopOpacity={isWhite ? '0.98' : '0.84'} />
            <stop offset="56%" stopColor={stopMid} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Angled overhead directional shadow cast across the wooden square */}
        {!compact && (
          <>
            <ellipse cx="38" cy="73" rx="22" ry="6.2" fill="rgba(0,0,0,0.34)" />
            <ellipse cx="32" cy="71.5" rx="23.5" ry="6" fill="rgba(0,0,0,0.56)" />
          </>
        )}

        {/* Turned 3D tiered concentric Staunton pedestal base (overhead sitting feel) */}
        <ellipse cx="32" cy="69" rx="22.5" ry="6.8" fill={stopDeep} stroke={strokeCol} strokeWidth="1.2" />
        <path
          d="M11.5 64.5 C11.5 57.5 52.5 57.5 52.5 64.5 L52.5 68.5 C52.5 74.8 11.5 74.8 11.5 68.5 Z"
          fill={`url(#${bodyId})`}
          stroke={strokeCol}
          strokeWidth="1.15"
        />
        <ellipse cx="32" cy="62.2" rx="19.8" ry="5.6" fill={`url(#${baseGradId})`} stroke={strokeCol} strokeWidth="0.95" />
        <ellipse cx="32" cy="60.4" rx="17" ry="4.4" fill="none" stroke={isWhite ? '#fffdf5' : '#6c6c78'} strokeWidth="0.7" opacity="0.6" />
        <ellipse cx="32" cy="59" rx="15" ry="3.7" fill={collarCol} stroke={strokeCol} strokeWidth="0.85" />

        {/* PAWN */}
        {type === 'p' && (
          <g>
            <path
              d="M20.5 59 C22.5 47 24.5 39 24.5 35 L39.5 35 C39.5 39 41.5 47 43.5 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="35" rx="11.2" ry="3.6" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="1" />
            <circle cx="32" cy="22.5" r="12.6" fill={`url(#${bodyId})`} stroke={strokeCol} strokeWidth="1.1" />
            <circle cx="32" cy="22.5" r="11.6" fill={`url(#${shineId})`} />
            <ellipse cx="27" cy="18" rx="3.4" ry="2.2" transform="rotate(-25 27 18)" fill="#fff" opacity={isWhite ? '0.68' : '0.32'} />
          </g>
        )}

        {/* ROOK */}
        {type === 'r' && (
          <g>
            <path
              d="M18 59 L21.5 29.5 L42.5 29.5 L46 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="29.5" rx="13" ry="3.8" fill={collarCol} stroke={strokeCol} strokeWidth="1" />
            <path
              d="M15.5 27.5 L15.5 12.5 L22.5 12.5 L22.5 18.5 L28.5 18.5 L28.5 12.5 L35.5 12.5 L35.5 18.5 L41.5 18.5 L41.5 12.5 L48.5 12.5 L48.5 27.5 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <ellipse cx="32" cy="20" rx="13.5" ry="3.4" fill={`url(#${shineId})`} />
          </g>
        )}

        {/* KNIGHT */}
        {type === 'n' && (
          <g>
            <path
              d="M18.5 59 C19.5 49 22.5 43.5 24.5 37.5 C21.5 34.5 18.5 30.5 18.5 25 C18.5 19 24.5 11.5 33 10 L35 5.5 L40.5 11 C46 13.5 49 18.5 50 24.5 L51 28 C47.5 30 43.5 31 40 31 C40.5 36 44.5 43 45.5 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M26.5 15 C34 14 41.5 17 45 22.5 L40.5 23.5 C36 20.5 31 19.5 25.5 21.5 Z"
              fill={isWhite ? '#ffffff' : '#6c6c75'}
              opacity="0.52"
            />
            <circle cx="38.5" cy="18.8" r="2" fill={isWhite ? '#4a3b24' : '#e4e4e7'} />
            <path d="M23 39 C26 42 30 43 34 42" fill="none" stroke={strokeCol} strokeWidth="1.25" opacity="0.6" />
          </g>
        )}

        {/* BISHOP */}
        {type === 'b' && (
          <g>
            <path
              d="M19.5 59 C21.5 46 24.5 38 25.5 32.5 L38.5 32.5 C39.5 38 42.5 46 44.5 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="32.5" rx="12" ry="3.6" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="1" />
            <path
              d="M22.5 30.5 C20.5 22 25.5 13 32 10 C38.5 13 43.5 22 41.5 30.5 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <line x1="28.5" y1="21.5" x2="36" y2="15.5" stroke={strokeCol} strokeWidth="1.9" strokeLinecap="round" opacity="0.72" />
            <circle cx="32" cy="7.5" r="3.6" fill={`url(#${bodyId})`} stroke={strokeCol} strokeWidth="1" />
            <path d="M22.5 30.5 C20.5 22 25.5 13 32 10 C38.5 13 43.5 22 41.5 30.5 Z" fill={`url(#${shineId})`} />
          </g>
        )}

        {/* QUEEN */}
        {type === 'q' && (
          <g>
            <path
              d="M18.5 59 C21.5 45.5 24.5 36.5 25.5 30.5 L38.5 30.5 C39.5 36.5 42.5 45.5 45.5 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="30.5" rx="12.6" ry="3.8" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="1" />
            <path
              d="M17.5 27.5 L13.5 13 L22.5 20.5 L26.5 10 L32 19.5 L37.5 10 L41.5 20.5 L50.5 13 L46.5 27.5 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <circle cx="13.5" cy="12" r="2.9" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.9" />
            <circle cx="26.5" cy="9" r="2.9" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.9" />
            <circle cx="37.5" cy="9" r="2.9" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.9" />
            <circle cx="50.5" cy="12" r="2.9" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.9" />
            <circle cx="32" cy="20.5" r="2.6" fill={`url(#${shineId})`} />
          </g>
        )}

        {/* KING */}
        {type === 'k' && (
          <g>
            <path
              d="M17.5 59 C21.5 44.5 24.5 36 25.5 29.5 L38.5 29.5 C39.5 36 42.5 44.5 46.5 59 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="29.5" rx="13" ry="3.8" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="1" />
            <path
              d="M20.5 27.5 C18.5 19.5 24 13.5 32 13.5 C40 13.5 45.5 19.5 43.5 27.5 Z"
              fill={`url(#${bodyId})`}
              stroke={strokeCol}
              strokeWidth="1.1"
            />
            <ellipse cx="32" cy="20.5" rx="10.5" ry="6.2" fill={`url(#${shineId})`} />
            <rect x="29.8" y="2.5" width="4.4" height="12.5" rx="1" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.95" />
            <rect x="25.5" y="6" width="13" height="4.4" rx="1" fill={`url(#${rimId})`} stroke={strokeCol} strokeWidth="0.95" />
          </g>
        )}
      </svg>
    </div>
  );
}
