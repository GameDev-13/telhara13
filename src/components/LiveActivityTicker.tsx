import React from 'react';
import { Flame, Trophy } from 'lucide-react';

const FEED_ITEMS = [
  { name: 'Aarav', action: 'won ₹400 in Tournament' },
  { name: 'Priya S.', action: 'unlocked Gold Striker badge (+₹150)' },
  { name: 'Rohan K.', action: 'beat Hard Computer in Tournament' },
  { name: 'Sneha', action: 'climbed Ladder to 94 in Snake & Ladder' },
  { name: 'Vikram', action: 'won ₹1,000 Custom Bet vs Friend' },
  { name: 'Ananya', action: 'won 2v2 Team Up match' },
  { name: 'Karan M.', action: 'unlocked Royal Shark badge (+₹300)' },
  { name: 'Meera', action: 'won ₹200 in Snake & Ladder' },
  { name: 'Dev', action: 'captured 3 tokens in Classic Ludo' },
  { name: 'Ritika', action: 'won ₹2,500 in Tournament' },
  { name: 'Arjun', action: 'joined a ₹500 Tournament table' },
  { name: 'Kavya', action: 'unlocked High Roller badge (+₹50)' },
  { name: 'Siddharth', action: 'won ₹800 in Tournament' },
  { name: 'Pooja', action: 'reached 100 first in Snake & Ladder' },
  { name: 'Nikhil', action: 'unlocked Joker Whale badge (+₹1,000)' },
];

export function LiveActivityTicker() {
  // Duplicate array for seamless infinite loop
  const track = [...FEED_ITEMS, ...FEED_ITEMS];

  return (
    <div
      className="fixed bottom-16 lg:bottom-0 left-0 lg:left-64 right-0 z-20 h-8 bg-[#050508]/95 border-t border-amber-400/20 backdrop-blur-md overflow-hidden flex items-center"
      aria-label="Live player activity"
    >
      <div className="shrink-0 h-full px-3 bg-gradient-to-r from-[#b87c08] to-[#d99b16] text-black flex items-center gap-1.5 text-[10px] font-display font-extrabold uppercase tracking-wider z-10 shadow-[4px_0_16px_rgba(0,0,0,0.8)]">
        <Flame className="w-3 h-3 fill-current" />
        Live
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div className="animate-ticker flex items-center gap-6 px-4 whitespace-nowrap">
          {track.map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
              <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
              <strong className="text-amber-200 font-semibold">{item.name}</strong>
              <span className="text-slate-400">{item.action}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
