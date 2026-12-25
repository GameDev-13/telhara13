import React, { useEffect } from 'react';
import { BrandMark } from './BrandMark';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1350);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      onClick={onComplete}
      className="fixed inset-0 z-[100] royale-bg flex flex-col items-center justify-center p-6 cursor-pointer select-none"
      role="status"
      aria-label="Loading ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ"
    >
      <div className="animate-splash-crest flex flex-col items-center gap-5 text-center">
        <BrandMark size="xl" stacked />
        <p className="text-sm text-amber-100/75 max-w-xs">
          Classic Ludo, Tournament Mode, 3D Chess &amp; Snake &amp; Ladder
        </p>
        <div className="w-44 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#B87C08] via-[#FFD54F] to-[#F5B82E] animate-pulse shadow-[0_0_12px_rgba(255,213,79,0.7)]" />
        </div>
        <span className="text-xs text-amber-200/50">Tap anywhere to enter</span>
      </div>
    </div>
  );
}
