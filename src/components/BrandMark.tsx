import React from 'react';

interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  stacked?: boolean;
}

export const JOKER_LOGO_URL = '/src/assets/images/joker_logo_v2_1797933175711.jpg';

export function BrandMark({ size = 'md', showText = true, stacked = false }: BrandMarkProps) {
  const iconSize =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'xl'
      ? 'w-24 h-24 rounded-3xl'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : 'w-11 h-11 rounded-xl';

  const titleSize =
    size === 'xs'
      ? 'text-[11px] leading-none !tracking-[0.01em]'
      : size === 'sm'
      ? 'text-[14px] leading-none'
      : size === 'xl'
      ? 'text-3xl sm:text-4xl leading-tight'
      : size === 'lg'
      ? 'text-2xl leading-tight'
      : 'text-lg leading-none';

  const subtitleSize = size === 'xl' ? 'text-[10px] tracking-[0.42em]' : 'text-[8px] tracking-[0.34em]';

  return (
    <div
      className={`inline-flex ${
        stacked
          ? 'flex-col items-center text-center gap-2.5'
          : size === 'xs'
          ? 'flex-row items-center gap-1.5'
          : 'flex-row items-center gap-2.5'
      } shrink-0 select-none`}
    >
      <div
        className={`${iconSize} relative p-[1.5px] bg-gradient-to-br from-[#FFF3B0] via-[#F5B82E] to-[#9E6404] shadow-[0_6px_24px_rgba(245,184,46,0.52),0_0_16px_rgba(255,213,79,0.28)] shrink-0`}
      >
        <div className="w-full h-full rounded-[inherit] overflow-hidden bg-[#040406]">
          <img
            src={JOKER_LOGO_URL}
            alt="ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Crest Logo"
            className="w-full h-full object-cover scale-108"
          />
        </div>
      </div>

      {showText && (
        <div className={`flex flex-col ${stacked ? 'items-center' : 'items-start'}`}>
          <span className={`${titleSize} joker-wordmark font-black whitespace-nowrap tracking-wide`}>
            ꪻᴇʟʜᴀʀᴀ <span className="joker-wordmark-light font-bold">𝓒ʟᴜʙ</span>
          </span>
          {(size === 'lg' || size === 'xl' || size === 'md') && (
            <span className={`${subtitleSize} uppercase font-bold text-amber-300/75 mt-1 whitespace-nowrap`}>
              Royale Arena · ₹ Club
            </span>
          )}
        </div>
      )}
    </div>
  );
}
