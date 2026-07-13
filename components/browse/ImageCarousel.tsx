"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, Images } from "lucide-react";

interface ImageCarouselProps {
  imageUrls: string[];
  title: string;
}

export default function ImageCarousel({ imageUrls, title }: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (imageUrls.length === 0) return null;

  if (imageUrls.length === 1) {
    return (
      <div className="relative mb-6 overflow-hidden rounded-xl bg-slate-100 h-72">
        <Image
          src={imageUrls[0]}
          alt={title}
          fill
          sizes="(max-width: 768px) 100vw, 700px"
          className="object-cover"
          priority
        />
      </div>
    );
  }

  const prev = () => setCurrentIndex((i) => (i - 1 + imageUrls.length) % imageUrls.length);
  const next = () => setCurrentIndex((i) => (i + 1) % imageUrls.length);

  // Up to 4 preview images for the right grid
  const previewImages = imageUrls.slice(1, 5);

  return (
    <div className="mb-6">
      {/* Mobile: single-image carousel */}
      <div className="md:hidden relative overflow-hidden rounded-xl bg-slate-100 h-72">
        <Image
          src={imageUrls[currentIndex]}
          alt={`${title} ${currentIndex + 1}`}
          fill
          sizes="100vw"
          className="object-cover"
          priority={currentIndex === 0}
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

      {/* Desktop: Airbnb-style mosaic */}
      <div className="hidden md:flex gap-2 h-[420px] relative overflow-hidden rounded-xl">
        {/* Main large image — left half */}
        <div className="relative flex-1 overflow-hidden bg-slate-100">
          <Image
            src={imageUrls[0]}
            alt={`${title} 1`}
            fill
            sizes="(max-width: 1024px) 50vw, 500px"
            className="object-cover"
            priority
          />
        </div>

        {/* Right 2×2 preview grid */}
        {previewImages.length > 0 && (
          <div
            className="grid gap-2"
            style={{
              width: "calc(50% - 4px)",
              gridTemplateColumns: "1fr 1fr",
              gridTemplateRows: previewImages.length <= 2 ? "1fr" : "1fr 1fr",
            }}
          >
            {previewImages.map((url, i) => (
              <div key={`${url}-${i}`} className="relative overflow-hidden bg-slate-100">
                <Image
                  src={url}
                  alt={`${title} ${i + 2}`}
                  fill
                  sizes="(max-width: 1024px) 25vw, 250px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        )}

        {/* "Show all photos" button — bottom right */}
        <button
          onClick={() => setLightboxOpen(true)}
          className="absolute bottom-4 right-4 flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium px-3 py-2 rounded-lg shadow-sm transition-colors"
        >
          <Images className="w-4 h-4" />
          Show all photos
        </button>
      </div>

      {/* Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 bg-black/90 z-50 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <div className="max-w-5xl mx-auto px-4 py-12">
            {/* Close button */}
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-white text-lg font-semibold">{title}</h2>
              <button
                onClick={() => setLightboxOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* All images grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {imageUrls.map((url, i) => (
                <div key={`${url}-lightbox-${i}`} className="relative overflow-hidden rounded-xl bg-slate-800 aspect-video">
                  <Image
                    src={url}
                    alt={`${title} ${i + 1}`}
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
