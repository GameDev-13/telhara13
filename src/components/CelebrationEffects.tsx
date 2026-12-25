import React from 'react';

const CONFETTI_COLORS = [
  '#FFD54F',
  '#F5B82E',
  '#10B981',
  '#F43F5E',
  '#38BDF8',
  '#FFF7CC',
  '#A855F7',
];

const VICTORY_CONFETTI = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  left: ((i * 23.7 + 7) % 100),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  sizeW: 6 + (i % 4) * 2.5,
  sizeH: 10 + (i % 3) * 4,
  drift: `${(i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 14)}px`,
  dur: `${2.4 + (i % 7) * 0.35}s`,
  delay: `${(i % 12) * 0.18}s`,
  round: i % 5 === 0,
}));

const PASS_BURST = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const dist = 76 + (i % 3) * 32;
  return {
    id: i,
    bx: `${Math.round(Math.cos(angle) * dist)}px`,
    by: `${Math.round(Math.sin(angle) * dist)}px`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 7 + (i % 3) * 3,
    round: i % 2 === 0,
  };
});

export function PassCelebrationOverlay({
  label,
  accentColor,
}: {
  label: string;
  accentColor: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden rounded-2xl">
      {/* Radial golden burst */}
      <div
        className="absolute left-1/2 top-1/2 w-28 h-28 rounded-full border-2 border-amber-300/80 animate-burst-ring"
        style={{ boxShadow: `0 0 24px ${accentColor}` }}
      />

      {/* Confetti burst particles */}
      {PASS_BURST.map((p) => (
        <span
          key={p.id}
          className={`absolute left-1/2 top-1/2 animate-pass-burst ${p.round ? 'rounded-full' : 'rounded-xs'}`}
          style={
            {
              width: p.size,
              height: p.round ? p.size : p.size * 0.6,
              backgroundColor: p.color,
              boxShadow: `0 0 8px ${p.color}`,
              '--bx': p.bx,
              '--by': p.by,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Glowing Passed Badge */}
      <div
        className="absolute left-1/2 top-1/2 animate-pass-banner whitespace-nowrap px-5 py-2 rounded-2xl bg-[#09090d]/95 border-2 border-amber-300 shadow-[0_0_32px_rgba(255,213,79,0.65)] text-center"
      >
        <p className="text-base sm:text-lg font-display font-extrabold tracking-wide bg-gradient-to-r from-[#fff8c4] via-[#ffd54f] to-[#f59e0b] bg-clip-text text-transparent">
          🎉 PASSED!
        </p>
        <p className="text-[11px] font-semibold text-amber-100/90 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export function VictoryCelebrationBackdrop({ showBurst = true }: { showBurst?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* Warm golden spotlight glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_42%,rgba(255,213,79,0.22),transparent_70%)]" />

      {/* Expanding golden celebration rings */}
      {showBurst && (
        <>
          <div className="absolute left-1/2 top-1/2 w-56 h-56 rounded-full border-2 border-amber-300/45 animate-burst-ring" />
          <div
            className="absolute left-1/2 top-1/2 w-56 h-56 rounded-full border-2 border-emerald-400/35 animate-burst-ring"
            style={{ animationDelay: '0.7s' }}
          />
          <div
            className="absolute left-1/2 top-1/2 w-56 h-56 rounded-full border-2 border-rose-400/35 animate-burst-ring"
            style={{ animationDelay: '1.4s' }}
          />
        </>
      )}

      {/* Full-screen falling confetti ribbons */}
      {VICTORY_CONFETTI.map((c) => (
        <span
          key={c.id}
          className={`absolute top-0 animate-confetti-fall ${c.round ? 'rounded-full' : 'rounded-xs'}`}
          style={
            {
              left: `${c.left}%`,
              width: c.sizeW,
              height: c.round ? c.sizeW : c.sizeH,
              backgroundColor: c.color,
              boxShadow: `0 0 8px ${c.color}88`,
              '--cf-drift': c.drift,
              '--cf-dur': c.dur,
              '--cf-delay': c.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
