import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getSavedThemeMode, setThemeMode, subscribeThemeMode, type AppThemeMode } from '../lib/theme';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const [mode, setMode] = useState<AppThemeMode>(() => getSavedThemeMode());

  useEffect(() => {
    return subscribeThemeMode(setMode);
  }, []);

  const toggle = () => {
    const next: AppThemeMode = mode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    setMode(next);
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        title={mode === 'dark' ? 'Switch to Maroon & Gold (Light Mode)' : 'Switch to Black & Gold (Dark Mode)'}
        aria-label={mode === 'dark' ? 'Switch to Maroon and Gold light theme' : 'Switch to Black and Gold dark theme'}
        className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        {mode === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-amber-300" />}
        <span className="hidden sm:inline">{mode === 'dark' ? 'Maroon' : 'Dark'}</span>
      </button>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => {
          setThemeMode('dark');
          setMode('dark');
        }}
        className={`py-2.5 px-3 rounded-xl text-xs font-display font-bold border inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
          mode === 'dark'
            ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#090702] border-amber-200 shadow-[0_0_16px_rgba(245,184,46,0.35)]'
            : 'bg-black/35 border-amber-400/25 text-amber-100 hover:border-amber-400/50'
        }`}
      >
        <Moon className="w-4 h-4" />
        Dark · Black &amp; Gold
      </button>
      <button
        type="button"
        onClick={() => {
          setThemeMode('light');
          setMode('light');
        }}
        className={`py-2.5 px-3 rounded-xl text-xs font-display font-bold border inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
          mode === 'light'
            ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#2a040c] border-amber-200 shadow-[0_0_16px_rgba(245,184,46,0.35)]'
            : 'bg-[#4f0d1b]/65 border-amber-400/25 text-amber-100 hover:border-amber-400/50'
        }`}
      >
        <Sun className="w-4 h-4" />
        Light · Maroon &amp; Gold
      </button>
    </div>
  );
}
