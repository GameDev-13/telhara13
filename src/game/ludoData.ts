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

  const countThreatsAt = (trackIdx: number): number => {
    if (SAFE_TRACK_INDICES.has(trackIdx)) return 0;
    let threats = 0;
    for (const opp of allPlayers) {
      if (opp.color === player.color) continue;
      if (isTeamMode && TEAM_PARTNER[player.color] === opp.color) continue;
      for (const os of opp.tokens) {
        if (os < 0 || os > 50) continue;
        const oppTrack = getTrackIndex(opp.color, os)!;
        const dist = (trackIdx - oppTrack + 52) % 52;
        if (dist >= 1 && dist <= 6) {
          threats += opp.isBot ? 1 : 1.6;
        }
      }
    }
    return threats;
  };

  let bestIdx = valid[0];
  let bestScore = -9999;

  for (const idx of valid) {
    const step = player.tokens[idx];
    let score = 0;

    if (step === -1 && roll === 6) {
      const startTrack = START_INDEX[player.color];
      const activeCount = player.tokens.filter((t) => t >= 0 && t < MAX_STEP).length;
      score += isGrandmaster ? (activeCount === 0 ? 115 : activeCount === 1 ? 82 : 58) : 34;
      // Extra bonus if exiting base captures an enemy token on start square
      for (const opp of allPlayers) {
        if (opp.color === player.color) continue;
        if (isTeamMode && TEAM_PARTNER[player.color] === opp.color) continue;
        if (opp.tokens.some((os) => os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === startTrack)) {
          score += isGrandmaster ? 120 : 60;
        }
      }
    } else {
      const nextStep = step + roll;
      const curTrack = step >= 0 && step <= 50 ? getTrackIndex(player.color, step) : null;
      const curThreat = curTrack !== null ? countThreatsAt(curTrack) : 0;

      if (nextStep === MAX_STEP) {
        // Reaching home grants a bonus roll + guarantees safety
        score += isGrandmaster ? 180 : 95;
      } else if (nextStep >= 51) {
        // Safe home stretch! Massive bonus for escaping outer-track danger
        score += isGrandmaster ? 78 + (nextStep - 50) * 8 + curThreat * 28 : 42 + nextStep * 0.4;
      } else {
        const nextTrack = getTrackIndex(player.color, nextStep)!;
        const nextThreat = countThreatsAt(nextTrack);

        // Moving out of danger saves high-progress tokens
        if (curThreat > 0 && nextThreat === 0) {
          score += isGrandmaster ? 48 + step * 1.15 : 18;
        }
        // Entering danger penalizes risking advanced tokens
        if (nextThreat > 0) {
          score -= isGrandmaster ? (26 + step * 1.05) * nextThreat : 10 * nextThreat;
        }

        // Safe star and start sanctuary bonus
        if (SAFE_TRACK_INDICES.has(nextTrack)) {
          score += isGrandmaster ? 42 + (curThreat > 0 ? 35 : 0) : 26;
        }

        // Blocking bonus: stacking two own tokens on same safe/tactical tile
        const matesOnTile = player.tokens.filter(
          (ms, mIdx) => mIdx !== idx && ms >= 0 && ms <= 50 && getTrackIndex(player.color, ms) === nextTrack
        ).length;
        if (matesOnTile > 0 && SAFE_TRACK_INDICES.has(nextTrack)) {
          score += isGrandmaster ? 16 : 6;
        }

        // Capture evaluation — prioritize capturing furthest-advanced human tokens!
        if (!SAFE_TRACK_INDICES.has(nextTrack)) {
          for (const opp of allPlayers) {
            if (opp.color === player.color) continue;
            if (isTeamMode && TEAM_PARTNER[player.color] === opp.color) continue;
            let bestCapturedStep = -1;
            opp.tokens.forEach((os) => {
              if (os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === nextTrack) {
                if (os > bestCapturedStep) bestCapturedStep = os;
              }
            });
            if (bestCapturedStep >= 0) {
              const targetWeight = opp.isBot ? 1 : 1.45;
              const killValue = (130 + bestCapturedStep * 2.2) * targetWeight;
              score += isGrandmaster ? killValue : difficulty === 'tactical' ? 76 + bestCapturedStep * 0.8 : 50;
            }
          }
        }

        // Stalking bonus in Grandmaster: position 1..5 tiles behind an exposed opponent
        if (isGrandmaster && nextThreat === 0) {
          for (const opp of allPlayers) {
            if (opp.color === player.color) continue;
            if (isTeamMode && TEAM_PARTNER[player.color] === opp.color) continue;
            for (const os of opp.tokens) {
              if (os < 0 || os > 50) continue;
              const oppTrack = getTrackIndex(opp.color, os)!;
              if (SAFE_TRACK_INDICES.has(oppTrack)) continue;
              const dist = (oppTrack - nextTrack + 52) % 52;
              if (dist >= 1 && dist <= 6) {
                score += (opp.isBot ? 12 : 24) + os * 0.3;
              }
            }
          }
        }
      }

      // General forward progress urgency
      score += step * (isGrandmaster ? 0.65 : 0.35) + roll * 0.85;
    }

    if (difficulty === 'balanced') score += (Math.random() - 0.5) * 14;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
