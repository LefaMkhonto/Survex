"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ImageCarouselProps {
  imageUrls: string[];
  title: string;
}

export default function ImageCarousel({ imageUrls, title }: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (imageUrls.length === 0) return null;

  if (imageUrls.length === 1) {
    return (
      <div className="mb-6 overflow-hidden rounded-xl bg-slate-100 h-72">
        <img src={imageUrls[0]} alt={title} className="w-full h-full object-cover" />
      </div>
    );
  }

  const prev = () => setCurrentIndex((i) => (i - 1 + imageUrls.length) % imageUrls.length);
  const next = () => setCurrentIndex((i) => (i + 1) % imageUrls.length);

  return (
    <div className="mb-6">
      {/* Mobile: single-image carousel */}
      <div className="md:hidden relative overflow-hidden rounded-xl bg-slate-100 h-72">
        <img
          src={imageUrls[currentIndex]}
          alt={`${title} ${currentIndex + 1}`}
          className="w-full h-full object-cover"
        />

        <button
          onClick={prev}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 flex items-center justify-center text-white transition-colors"
          aria-label="Previous image"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={next}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 flex items-center justify-center text-white transition-colors"
          aria-label="Next image"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Dot indicators */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
          {imageUrls.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              aria-label={`Go to image ${i + 1}`}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentIndex ? "bg-white" : "bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Desktop: grid */}
      <div className="hidden md:grid gap-3 grid-cols-2">
        {imageUrls.map((url, i) => (
          <div key={`${url}-${i}`} className="overflow-hidden rounded-xl bg-slate-100 h-72">
            <img
              src={url}
              alt={`${title} ${i + 1}`}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
