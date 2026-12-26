import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

interface BannerSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  to: string;
  image: string;
  alt: string;
}

const SLIDES: BannerSlide[] = [
  {
    id: 'welcome-ludo',
    eyebrow: 'Welcome to',
    title: 'LUDO — Play, Compete & Win!',
    subtitle: 'Challenge your friends or join the Tournament!',
    ctaLabel: 'View Rewards',
    to: '/rewards?tab=redeem',
    image: '/src/assets/images/banner_tournament_gold_1797933642301.jpg',
    alt: 'Black and gold Ludo tournament trophy crown with obsidian dice and gold coins',
  },
  {
    id: 'classic',
    eyebrow: 'Classic Black & Gold Ludo',
    title: 'Smooth 3D Board, Corner Dice Rolls',
    subtitle: 'Play 2, 3, or 4 players locally with friends or customize Computer seats anytime.',
    ctaLabel: 'Play Classic',
    to: '/play/classic',
    image: '/src/assets/images/banner_classic_ludo_1797933642118.jpg',
    alt: 'Obsidian black and brushed gold 3D Ludo board with metallic tokens',
  },
  {
    id: 'friends',
    eyebrow: 'Private Friend Room',
    title: 'Add 2, 3 or 4 Friends & Bet Together',
    subtitle: 'Share your invite room code on WhatsApp, set your custom ₹ stake, and let the winner take all.',
    ctaLabel: 'Create Friend Room',
    to: '/play/tournament?kind=friends',
    image: '/src/assets/images/banner_friend_room_1797933642622.jpg',
    alt: 'Four metallic Ludo pawns gathered around glossy white dice and gold coins',
  },
  {
    id: 'snakes',
    eyebrow: 'Fresh Board Every Match',
    title: 'Golden Snake & Ladder Arena',
    subtitle: 'Every game randomizes snakes and ladders for unpredictable climbs to square 100.',
    ctaLabel: 'Play Snake & Ladder',
    to: '/play/snake-ladder',
    image: '/src/assets/images/banner_snake_ladder_1797933643295.jpg',
    alt: 'Black and gold Snake and Ladder board with sculpted metallic serpent and glowing ladders',
  },
  {
    id: 'rewards',
    eyebrow: '₹ Royale Rewards',
    title: 'Gift Codes & Bet Milestone Bonuses',
    subtitle: 'Unlock bronze to diamond bet badges for bonus Rs after betting, plus official gift code drops.',
    ctaLabel: 'Open Rewards',
    to: '/rewards?tab=redeem',
    image: '/src/assets/images/banner_rewards_vault_1797933644231.jpg',
    alt: 'Black and gold treasure vault glowing with stacked coins and royal shield badges',
  },
];

const AUTO_SCROLL_MS = 4000;

export function HeroBannerCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const goNext = useCallback(() => {
    setIndex((prev) => (prev + 1) % SLIDES.length);
  }, []);

  const goPrev = useCallback(() => {
    setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(goNext, AUTO_SCROLL_MS);
    return () => window.clearInterval(timer);
  }, [paused, goNext]);

  return (
    <section
      className="relative rounded-3xl overflow-hidden border border-amber-400/25 shadow-[0_18px_50px_rgba(0,0,0,0.65)] bg-[#07070a] h-[220px] sm:h-[260px] lg:h-[300px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Featured ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ banners"
    >
      {/* Slides Stack */}
      {SLIDES.map((slide, idx) => {
        const active = idx === index;
        return (
          <div
            key={slide.id}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              active ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
            }`}
          >
            {/* Fallback dark-gold gradient + Generated Image */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#0e0c08] via-[#090807] to-[#1a1306]" />
            <img
              src={slide.image}
              alt={slide.alt}
              loading={active ? 'eager' : 'lazy'}
              decoding="async"
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover object-right transition-transform duration-[4500ms] ease-out ${
                active ? 'scale-105' : 'scale-100'
              }`}
            />

            {/* Measured Left-to-Right Contrast Scrim */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#050508]/95 via-[#050508]/75 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050508]/70 via-transparent to-transparent" />

            {/* Slide Copy */}
            <div className="relative h-full flex flex-col justify-center px-6 sm:px-10 lg:px-12 max-w-[600px]">
              <p className="text-[11px] sm:text-xs font-semibold tracking-[0.14em] uppercase text-amber-300/90 mb-2">
                {slide.eyebrow}
              </p>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl lg:text-3xl text-white leading-tight tracking-tight text-balance">
                {slide.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-md leading-relaxed line-clamp-2">
                {slide.subtitle}
              </p>
              <div className="mt-4 sm:mt-5">
                <Link
                  to={slide.to}
                  className="btn-3d-gold px-5 py-2.5 rounded-xl text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {slide.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        );
      })}

      {/* Prev / Next Controls */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous banner"
        className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-amber-400/20 border border-amber-400/30 text-amber-200 items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next banner"
        className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-amber-400/20 border border-amber-400/30 text-amber-200 items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Gold Indicator Bars */}
      <div className="absolute bottom-3.5 left-6 sm:left-10 lg:left-12 z-20 flex items-center gap-2">
        {SLIDES.map((s, idx) => {
          const active = idx === index;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`Show banner ${idx + 1}: ${s.eyebrow}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                active ? 'w-8 bg-amber-400 shadow-[0_0_10px_rgba(245,184,46,0.7)]' : 'w-2 bg-white/30 hover:bg-white/55'
              }`}
            />
          );
        })}
      </div>
    </section>
  );
}
