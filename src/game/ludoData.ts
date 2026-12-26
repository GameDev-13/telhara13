import type { BotDifficulty, PlayerColor } from '../types';

export interface Coord {
  r: number; // 0..14 row
  c: number; // 0..14 col
}

// Standard 52-square clockwise outer track starting from Red entry (6,1)
export const OUTER_TRACK: Coord[] = [
  // Red bottom-left heading right (0..4)
  { r: 6, c: 1 }, { r: 6, c: 2 }, { r: 6, c: 3 }, { r: 6, c: 4 }, { r: 6, c: 5 },
  // Up Green left column (5..10)
  { r: 5, c: 6 }, { r: 4, c: 6 }, { r: 3, c: 6 }, { r: 2, c: 6 }, { r: 1, c: 6 }, { r: 0, c: 6 },
  // Top middle (11)
  { r: 0, c: 7 },
  // Down Green right column (12..17)
  { r: 0, c: 8 }, { r: 1, c: 8 }, { r: 2, c: 8 }, { r: 3, c: 8 }, { r: 4, c: 8 }, { r: 5, c: 8 },
  // Right Yellow top row (18..23)
  { r: 6, c: 9 }, { r: 6, c: 10 }, { r: 6, c: 11 }, { r: 6, c: 12 }, { r: 6, c: 13 }, { r: 6, c: 14 },
  // Right middle (24)
  { r: 7, c: 14 },
  // Left Yellow bottom row (25..30)
  { r: 8, c: 14 }, { r: 8, c: 13 }, { r: 8, c: 12 }, { r: 8, c: 11 }, { r: 8, c: 10 }, { r: 8, c: 9 },
  // Down Blue right column (31..36)
  { r: 9, c: 8 }, { r: 10, c: 8 }, { r: 11, c: 8 }, { r: 12, c: 8 }, { r: 13, c: 8 }, { r: 14, c: 8 },
  // Bottom middle (37)
  { r: 14, c: 7 },
  // Up Blue left column (38..43)
  { r: 14, c: 6 }, { r: 13, c: 6 }, { r: 12, c: 6 }, { r: 11, c: 6 }, { r: 10, c: 6 }, { r: 9, c: 6 },
  // Left Red bottom row (44..49)
  { r: 8, c: 5 }, { r: 8, c: 4 }, { r: 8, c: 3 }, { r: 8, c: 2 }, { r: 8, c: 1 }, { r: 8, c: 0 },
  // Left middle (50..51)
  { r: 7, c: 0 }, { r: 6, c: 0 },
];

export const START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const HOME_STRETCH: Record<PlayerColor, Coord[]> = {
  red: [
    { r: 7, c: 1 }, { r: 7, c: 2 }, { r: 7, c: 3 }, { r: 7, c: 4 }, { r: 7, c: 5 }, { r: 7, c: 6 },
  ],
  green: [
    { r: 1, c: 7 }, { r: 2, c: 7 }, { r: 3, c: 7 }, { r: 4, c: 7 }, { r: 5, c: 7 }, { r: 6, c: 7 },
  ],
  yellow: [
    { r: 7, c: 13 }, { r: 7, c: 12 }, { r: 7, c: 11 }, { r: 7, c: 10 }, { r: 7, c: 9 }, { r: 7, c: 8 },
  ],
  blue: [
    { r: 13, c: 7 }, { r: 12, c: 7 }, { r: 11, c: 7 }, { r: 10, c: 7 }, { r: 9, c: 7 }, { r: 8, c: 7 },
  ],
};

// Safe star squares + starting tiles
export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set([8, 21, 34, 47]);

export const YARD_SLOTS: Record<PlayerColor, Coord[]> = {
  red: [
    { r: 1.5, c: 1.5 }, { r: 1.5, c: 3.5 },
    { r: 3.5, c: 1.5 }, { r: 3.5, c: 3.5 },
  ],
  green: [
    { r: 1.5, c: 10.5 }, { r: 1.5, c: 12.5 },
    { r: 3.5, c: 10.5 }, { r: 3.5, c: 12.5 },
  ],
  yellow: [
    { r: 10.5, c: 10.5 }, { r: 10.5, c: 12.5 },
    { r: 12.5, c: 10.5 }, { r: 12.5, c: 12.5 },
  ],
  blue: [
    { r: 10.5, c: 1.5 }, { r: 10.5, c: 3.5 },
    { r: 12.5, c: 1.5 }, { r: 12.5, c: 3.5 },
  ],
};

// Partner mapping for Team Up 2v2 (opposite diagonals)
export const TEAM_PARTNER: Record<PlayerColor, PlayerColor> = {
  red: 'yellow',
  yellow: 'red',
  green: 'blue',
  blue: 'green',
};

// step = -1 (in yard), 0..50 (outer loop relative to color start), 51..55 (home stretch), 56 (finished!)
export const MAX_STEP = 56;

export function getTrackIndex(color: PlayerColor, step: number): number | null {
  if (step < 0 || step > 50) return null;
  return (START_INDEX[color] + step) % 52;
}

export function getTokenCoord(color: PlayerColor, tokenIdx: number, step: number): Coord {
  if (step < 0) return YARD_SLOTS[color][tokenIdx];
  if (step <= 50) {
    const idx = getTrackIndex(color, step)!;
    return OUTER_TRACK[idx];
  }
  if (step <= 55) {
    return HOME_STRETCH[color][step - 51];
  }
  // Center finished spot
  const offsets: Record<PlayerColor, Coord> = {
    red: { r: 7, c: 6.3 },
    green: { r: 6.3, c: 7 },
    yellow: { r: 7, c: 7.7 },
    blue: { r: 7.7, c: 7 },
  };
  return offsets[color];
}

export interface LudoPlayerState {
  color: PlayerColor;
  name: string;
  isBot: boolean;
  tokens: number[]; // length 4, values -1..56
  powerCharge: number; // 0..3 (3 = lightning ready in Rush)
  skipNext: boolean;
  teamId?: 'A' | 'B';
}

export function getValidTokenIndices(player: LudoPlayerState, roll: number): number[] {
  const valid: number[] = [];
  player.tokens.forEach((step, idx) => {
    if (step === -1) {
      if (roll === 6) valid.push(idx);
    } else if (step < MAX_STEP) {
      if (step + roll <= MAX_STEP) valid.push(idx);
    }
  });
  return valid;
}

export function calcPlayerProgressPct(player: LudoPlayerState): number {
  const total = player.tokens.reduce((sum, step) => sum + (step < 0 ? 0 : step), 0);
  return Math.min(100, Math.round((total / (MAX_STEP * 4)) * 100));
}

export function pickBotMove(
  player: LudoPlayerState,
  allPlayers: LudoPlayerState[],
  roll: number,
  difficulty: BotDifficulty,
  isTeamMode: boolean,
  _trapIndices?: Set<number>
): number {
  const valid = getValidTokenIndices(player, roll);
  if (valid.length === 1) return valid[0];
  if (difficulty === 'easy') {
    return valid[Math.floor(Math.random() * valid.length)];
  }

  const isGrandmaster = difficulty === 'grandmaster';

  const isEnemy = (opp: LudoPlayerState): boolean => {
    if (opp.color === player.color) return false;
    if (isTeamMode && TEAM_PARTNER[player.color] === opp.color) return false;
    return true;
  };

  const countThreatsAt = (trackIdx: number): number => {
    if (SAFE_TRACK_INDICES.has(trackIdx)) return 0;
    let threats = 0;
    for (const opp of allPlayers) {
      if (!isEnemy(opp)) continue;
      const w = opp.isBot ? 1 : 1.75;
      for (const os of opp.tokens) {
        if (os < 0 || os > 50) continue;
        const oppTrack = getTrackIndex(opp.color, os)!;
        const dist = (trackIdx - oppTrack + 52) % 52;
        if (dist >= 1 && dist <= 6) {
          threats += w;
        }
      }
    }
    return threats;
  };

  const countSecondaryThreatsAt = (trackIdx: number): number => {
    if (SAFE_TRACK_INDICES.has(trackIdx)) return 0;
    let farThreats = 0;
    for (const opp of allPlayers) {
      if (!isEnemy(opp)) continue;
      const w = opp.isBot ? 0.25 : 0.45;
      const oppStart = START_INDEX[opp.color];
      const startDist = (trackIdx - oppStart + 52) % 52;
      // Enemy sitting in base can roll 6 then reach 1..6 tiles ahead of their start
      if (opp.tokens.some((os) => os === -1) && startDist >= 1 && startDist <= 6) {
        farThreats += opp.isBot ? 0.2 : 0.35;
      }
      for (const os of opp.tokens) {
        if (os < 0 || os > 50) continue;
        const oppTrack = getTrackIndex(opp.color, os)!;
        const dist = (trackIdx - oppTrack + 52) % 52;
        if (dist >= 7 && dist <= 12) {
          farThreats += w;
        }
      }
    }
    return farThreats;
  };

  const activeCount = player.tokens.filter((t) => t >= 0 && t < MAX_STEP).length;
  const exposedOwnCount = player.tokens.filter((t) => {
    if (t < 0 || t > 50) return false;
    const tr = getTrackIndex(player.color, t)!;
    return !SAFE_TRACK_INDICES.has(tr);
  }).length;

  let bestIdx = valid[0];
  let bestScore = -99999;

  for (const idx of valid) {
    const step = player.tokens[idx];
    let score = 0;

    if (step === -1 && roll === 6) {
      const startTrack = START_INDEX[player.color];
      // Prioritize unlocking early tokens while keeping enough active runners
      score += isGrandmaster
        ? activeCount === 0
          ? 240
          : activeCount === 1
          ? 125
          : activeCount === 2
          ? 78
          : 48
        : 34;

      // Capture bonus if exiting onto an occupied start square (if ever unprotected)
      for (const opp of allPlayers) {
        if (!isEnemy(opp)) continue;
        if (opp.tokens.some((os) => os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === startTrack)) {
          score += isGrandmaster ? 160 : 60;
        }
      }

      // Bonus if an opponent is sitting 1..6 tiles ahead of our start square (immediate hunting setup)
      if (isGrandmaster) {
        for (const opp of allPlayers) {
          if (!isEnemy(opp)) continue;
          for (const os of opp.tokens) {
            if (os < 0 || os > 50) continue;
            const oppTrack = getTrackIndex(opp.color, os)!;
            if (SAFE_TRACK_INDICES.has(oppTrack)) continue;
            const ahead = (oppTrack - startTrack + 52) % 52;
            if (ahead >= 1 && ahead <= 6) {
              score += (opp.isBot ? 18 : 34) + os * 0.45;
            }
          }
        }
      }
    } else {
      const nextStep = step + roll;
      const curTrack = step >= 0 && step <= 50 ? getTrackIndex(player.color, step) : null;
      const curThreat = curTrack !== null ? countThreatsAt(curTrack) : 0;
      const curSafe = curTrack !== null && SAFE_TRACK_INDICES.has(curTrack);

      if (nextStep === MAX_STEP) {
        // Reaching exact home grants a bonus roll + guarantees victory progress
        score += isGrandmaster ? 260 : 95;
      } else if (nextStep >= 51) {
        // Safe home stretch — massive priority for escaping outer-track danger forever
        const alreadyInHome = step >= 51;
        score += isGrandmaster
          ? (alreadyInHome ? 55 : 135) + (nextStep - 50) * 14 + curThreat * 42 + step * 0.9
          : 42 + nextStep * 0.4;
      } else {
        const nextTrack = getTrackIndex(player.color, nextStep)!;
        const nextThreat = countThreatsAt(nextTrack);
        const nextFarThreat = isGrandmaster ? countSecondaryThreatsAt(nextTrack) : 0;
        const nextSafe = SAFE_TRACK_INDICES.has(nextTrack);

        // Moving out of immediate danger saves high-progress tokens
        if (curThreat > 0 && nextThreat === 0) {
          score += isGrandmaster ? 72 + step * 1.65 : 18;
        } else if (curThreat > 0 && nextThreat < curThreat) {
          score += isGrandmaster ? 34 + step * 0.8 : 8;
        }

        // Entering danger heavily penalizes risking advanced tokens (especially lone runner)
        if (nextThreat > 0) {
          const loneRunnerMult = isGrandmaster && exposedOwnCount <= 1 && step >= 20 ? 1.35 : 1;
          score -= isGrandmaster
            ? (38 + step * 1.35) * nextThreat * loneRunnerMult
            : 10 * nextThreat;
        }
        if (isGrandmaster && nextFarThreat > 0 && !nextSafe) {
          score -= (10 + step * 0.35) * nextFarThreat;
        }

        // Safe star and start sanctuary bonus
        if (nextSafe) {
          score += isGrandmaster ? 58 + (curThreat > 0 ? 48 : 0) + (curSafe ? -14 : 0) : 26;
        } else if (curSafe && isGrandmaster && nextThreat > 0) {
          // Do not leave a safe tile into immediate danger unless scoring a capture
          score -= 34 + step * 0.45;
        }

        // Blocking bonus: stacking two own tokens on a safe sanctuary tile
        const matesOnTile = player.tokens.filter(
          (ms, mIdx) => mIdx !== idx && ms >= 0 && ms <= 50 && getTrackIndex(player.color, ms) === nextTrack
        ).length;
        if (matesOnTile > 0 && nextSafe) {
          score += isGrandmaster ? 22 : 6;
        }

        // Capture evaluation — ruthlessly intercept furthest-advanced human tokens!
        if (!nextSafe) {
          let totalKillScore = 0;
          for (const opp of allPlayers) {
            if (!isEnemy(opp)) continue;
            let bestCapturedStep = -1;
            let capturedCount = 0;
            opp.tokens.forEach((os) => {
              if (os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === nextTrack) {
                capturedCount += 1;
                if (os > bestCapturedStep) bestCapturedStep = os;
              }
            });
            if (bestCapturedStep >= 0) {
              const targetWeight = opp.isBot ? 1 : 1.65;
              const lateGamePanic = bestCapturedStep >= 35 ? 115 : bestCapturedStep >= 22 ? 45 : 0;
              const killValue = (165 + bestCapturedStep * 3.1 + lateGamePanic + (capturedCount - 1) * 90) * targetWeight;
              totalKillScore += isGrandmaster
                ? killValue
                : difficulty === 'tactical'
                ? 76 + bestCapturedStep * 0.8
                : 50;
            }
          }
          score += totalKillScore;
        }

        // Grandmaster stalking bonus: position 1..6 tiles behind exposed enemy (extra turn pressure)
        if (isGrandmaster && nextThreat === 0) {
          for (const opp of allPlayers) {
            if (!isEnemy(opp)) continue;
            for (const os of opp.tokens) {
              if (os < 0 || os > 50) continue;
              const oppTrack = getTrackIndex(opp.color, os)!;
              if (SAFE_TRACK_INDICES.has(oppTrack)) continue;
              const dist = (oppTrack - nextTrack + 52) % 52;
              if (dist >= 1 && dist <= 6) {
                const urgency = os >= 35 ? 28 : 0;
                score += (opp.isBot ? 14 : 30) + os * 0.45 + urgency;
              }
            }
          }
        }

        // Bonus for keeping tokens spread outside the danger shadow of a mate
        if (isGrandmaster && nextStep > 45) {
          score += (nextStep - 44) * 9;
        }
      }

      // Forward progress urgency — favors finishing runners cleanly
      score += step * (isGrandmaster ? 0.85 : 0.35) + roll * 1.1;
    }

    if (difficulty === 'balanced') score += (Math.random() - 0.5) * 14;
    if (
      score > bestScore ||
      (isGrandmaster && score === bestScore && player.tokens[idx] > player.tokens[bestIdx])
    ) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
