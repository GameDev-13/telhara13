import React, { useEffect, useState } from 'react';
import { Music, Music2, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface AudioControlsProps {
  compact?: boolean;
}

export function AudioControls({ compact = false }: AudioControlsProps) {
  const [soundOn, setSoundOn] = useState(soundEngine.enabled);
  const [musicOn, setMusicOn] = useState(soundEngine.musicEnabled);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setSoundOn(soundEngine.enabled);
      setMusicOn(soundEngine.musicEnabled);
    });
  }, []);

  const btnSize = compact ? 'w-9 h-9 rounded-xl' : 'px-3 py-2 rounded-xl text-xs font-semibold gap-1.5';

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => {
          soundEngine.toggleSound();
          if (soundEngine.enabled) soundEngine.click();
        }}
        title={soundOn ? 'Sound OFF karein' : 'Sound ON karein'}
        aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
        className={`inline-flex items-center justify-center border transition-all cursor-pointer ${btnSize} ${
          soundOn
            ? 'bg-amber-400/20 border-amber-400/50 text-amber-200 hover:bg-amber-400/30'
            : 'bg-black/55 border-white/15 text-slate-400 hover:text-slate-200'
        }`}
      >
        {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        {!compact && <span>{soundOn ? 'Sound ON' : 'Sound OFF'}</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          soundEngine.toggleMusic();
          if (soundEngine.enabled) soundEngine.click();
        }}
        title={musicOn ? 'Music OFF karein' : 'Music ON karein'}
        aria-label={musicOn ? 'Mute background music' : 'Enable background music'}
        className={`inline-flex items-center justify-center border transition-all cursor-pointer ${btnSize} ${
          musicOn
            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
            : 'bg-black/55 border-white/15 text-slate-400 hover:text-slate-200'
        }`}
      >
        {musicOn ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
        {!compact && <span>{musicOn ? 'Music ON' : 'Music OFF'}</span>}
      </button>
    </div>
  );
}
