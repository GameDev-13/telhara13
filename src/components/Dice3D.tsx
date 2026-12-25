import React from 'react';

interface Dice3DProps {
  value: number;
  rolling?: boolean;
  disabled?: boolean;
  activeGlow?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  ariaLabel?: string;
}

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 22], [74, 22], [26, 50], [74, 50], [26, 78], [74, 78]],
};

export function Dice3D({
  value,
  rolling = false,
  disabled = false,
  activeGlow = false,
  size = 'md',
  onClick,
  ariaLabel = 'Roll dice',
}: Dice3DProps) {
  const safeValue = Math.min(6, Math.max(1, value || 1));
  const dims =
    size === 'xs'
      ? 'w-10 h-10 rounded-xl'
      : size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
      ? 'w-18 h-18 rounded-2xl'
      : 'w-14 h-14 rounded-2xl';
  const pipSize =
    size === 'xs'
      ? 'w-1.5 h-1.5'
      : size === 'sm'
      ? 'w-2 h-2'
      : size === 'lg'
      ? 'w-3.5 h-3.5'
      : 'w-2.5 h-2.5';

  const content = (
    <div
      className={`${dims} dice-3d-shell relative inline-flex items-center justify-center select-none ${
        rolling ? 'animate-dice-roll' : ''
      } ${activeGlow ? 'dice-corner-active' : ''} ${disabled && !activeGlow ? 'opacity-50' : ''}`}
    >
      {PIP_LAYOUTS[safeValue].map(([left, top], idx) => (
        <span
          key={idx}
          className={`${pipSize} dice-pip rounded-full absolute -translate-x-1/2 -translate-y-1/2`}
          style={{ left: `${left}%`, top: `${top}%` }}
        />
      ))}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || rolling}
        aria-label={ariaLabel}
        className={`relative rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-transform ${
          disabled ? 'cursor-default' : 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5'
        }`}
      >
        {content}
      </button>
    );
  }

  return content;
}
