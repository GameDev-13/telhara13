import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Dices, Gamepad2, Lock, Trophy, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { GameModeId } from '../../types';

const MODE_ORDER: GameModeId[] = ['classic', 'tournament', 'team'];

const MODE_ICONS: Record<GameModeId, React.ComponentType<{ className?: string }>> = {
  classic: Gamepad2,
  tournament: Trophy,
  team: Users,
  'snake-ladder': Dices,
};

export function PlayHubPage() {
  const { platformSettings, hasUnlockedTournament } = useApp();
  const tournamentUnlocked = hasUnlockedTournament;
  const modes = MODE_ORDER.map((id) => platformSettings.modes[id]).filter(Boolean);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="text-center">
        <p className="text-xs text-amber-300/80 mb-1">3 Royale Modes · Ludo, Snake &amp; Ladder, 3D Chess</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Game Selection
        </h1>
      </div>

      {/* Clean 3-Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {modes.map((mode) => {
          const Icon = MODE_ICONS[mode.id] || Compass;
          return (
            <div
              key={mode.id}
              className={`glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col items-center text-center justify-between gap-3.5 ${
                mode.enabled ? 'glass-panel-hover' : 'opacity-60'
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-black shadow-[0_6px_18px_rgba(245,184,46,0.35)] border border-amber-200/40"
                  style={{ background: `linear-gradient(135deg, #ffe27a, ${mode.accent})` }}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                <div>
                  <h2 className="text-sm sm:text-lg font-display font-bold text-white leading-tight">
                    {mode.name}
                  </h2>
                  <p className="text-[11px] font-mono text-amber-300 tabular-nums mt-0.5">
                    {mode.id === 'tournament'
                      ? tournamentUnlocked
                        ? 'Bet vs Bot · Free w/ Friends'
                        : 'First Recharge to Unlock'
                      : 'Free · Ludo · Snake · Chess'}
                  </p>
                </div>
              </div>

              <div className="w-full pt-2.5 border-t border-amber-400/15 flex justify-center">
                {mode.enabled ? (
                  <Link
                    to={`/play/${mode.id}`}
                    className="btn-3d-blue px-6 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    {mode.id === 'tournament' && !tournamentUnlocked && <Lock className="w-3.5 h-3.5" />}
                    {mode.id === 'tournament' && !tournamentUnlocked ? 'Recharge to Unlock' : 'Play'}
                  </Link>
                ) : (
                  <span className="text-xs font-medium text-rose-300">Unavailable</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
