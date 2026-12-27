"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, SlidersHorizontal, ArrowRight } from "lucide-react";
import type { HeroSlide } from "@/types/pos";
import { cn } from "@/lib/utils";

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const activeSlides = slides
    .filter((s) => s.isActive)
    .sort((a, b) => a.order - b.order);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const count = activeSlides.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [index, count]);

  if (count === 0) return null;

  const slide = activeSlides[index] || activeSlides[0];

  const prev = () => setIndex((i) => (i - 1 + count) % count);
  const next = () => setIndex((i) => (i + 1) % count);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    if (Math.abs(delta) > 40) {
      if (delta < 0) next();
      else prev();
    }
    touchStartXRef.current = null;
  };

  return (
    <div
      className="relative w-full min-h-[340px] sm:min-h-[380px] lg:min-h-[420px] rounded-2xl overflow-hidden shadow-md bg-[var(--color-primary)] group select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Images avec transition fluide */}
      {activeSlides.map((s, i) => (
        <div
          key={s.id}
          className={cn(
            "absolute inset-0 transition-opacity duration-700 ease-out",
            i === index ? "opacity-100 z-0" : "opacity-0 pointer-events-none"
          )}
        >
          <img
            src={s.imageUrl}
            alt={s.title}
            loading={i === 0 ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={i === 0 ? "high" : "low"}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F2B5B]/95 via-[#0F2B5B]/75 to-[#0F2B5B]/25" />
        </div>
      ))}

      {/* Contenu du slide actif */}
      <div className="relative z-10 min-h-[340px] sm:min-h-[380px] lg:min-h-[420px] flex flex-col justify-center p-5 pb-11 sm:p-8 sm:pb-12 lg:p-12 max-w-xl">
        <span className="inline-flex w-fit items-center rounded-full bg-[var(--color-accent)] text-white text-[11px] sm:text-sm font-bold px-3 sm:px-3.5 py-1 mb-2.5 sm:mb-3 shadow-sm">
          {slide.priceLabel}
        </span>

        <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
          {slide.title}
        </h1>

        <p className="mt-2 sm:mt-2.5 text-xs sm:text-base text-white/90 leading-relaxed line-clamp-3">
          {slide.subtitle}
        </p>

        <div className="mt-4 sm:mt-5 flex flex-wrap gap-2 sm:gap-2.5">
          <Link
            href={slide.primaryCtaHref || "/configurateur"}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-5 py-2.5 sm:py-3 min-h-[42px] sm:min-h-[44px] shadow-md transition"
          >
            <span>{slide.primaryCtaLabel || "Voir le pack"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={slide.secondaryCtaHref || "/configurateur"}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur border border-white/30 text-white font-semibold text-xs sm:text-sm px-3.5 sm:px-5 py-2.5 sm:py-3 min-h-[42px] sm:min-h-[44px] transition"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{slide.secondaryCtaLabel || "Composer mon pack"}</span>
          </Link>
        </div>
      </div>

      {/* Contrôles */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Slide précédent"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/30 hover:bg-black/50 text-white items-center justify-center backdrop-blur transition cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Slide suivant"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/30 hover:bg-black/50 text-white items-center justify-center backdrop-blur transition cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5">
            {activeSlides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Aller au slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className="h-11 min-w-[44px] flex items-center justify-center cursor-pointer group/dot"
              >
                <span
                  className={cn(
                    "block h-2 rounded-full transition-all",
                    i === index
                      ? "w-7 bg-[var(--color-accent)]"
                      : "w-2.5 bg-white/65 group-hover/dot:bg-white"
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
