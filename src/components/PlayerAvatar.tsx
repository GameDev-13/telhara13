import React from 'react';
import { ANIME_AVATAR_URLS, FEMALE_AVATAR_URLS, MALE_AVATAR_URLS } from '../lib/constants';

interface PlayerAvatarProps {
  avatarId?: string;
  frameId?: string;
  name?: string;
  gender?: 'male' | 'female';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: 'online' | 'in_match' | 'offline';
}

function pickIndex(seed: string, length: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % Math.max(1, length);
}

export function PlayerAvatar({
  avatarId = 'ace',
  name,
  gender,
  size = 'md',
}: PlayerAvatarProps) {
  const seed = (name && name.trim().length > 0 ? name.trim().toLowerCase() : '') || avatarId || 'player';
  const pool =
    gender === 'female'
      ? FEMALE_AVATAR_URLS
      : gender === 'male'
      ? MALE_AVATAR_URLS
      : ANIME_AVATAR_URLS;
  const imgUrl = pool[pickIndex(seed, pool.length)];

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'xl'
      ? 'w-20 h-20 rounded-2xl'
      : 'w-11 h-11 rounded-xl';

  return (
    <div
      className={`${sizeClass} relative overflow-hidden ring-1 ring-amber-400/50 bg-[#0d0d12] shrink-0 select-none shadow-[0_4px_14px_rgba(0,0,0,0.6),0_0_12px_rgba(245,184,46,0.18)]`}
      aria-label={name || 'Player Avatar'}
    >
      <img
        src={imgUrl}
        alt={name || 'Player Avatar'}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}
