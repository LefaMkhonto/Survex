"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface NavSection {
  id: string;
  label: string;
}

interface Props {
  sections: NavSection[];
}

export default function BusinessPageNav({ sections }: Props) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sections.length) return;

    const visibilityMap = new Map<string, boolean>();

    const observers = sections.map(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return null;

      const observer = new IntersectionObserver(
        ([entry]) => {
          visibilityMap.set(id, entry.isIntersecting);
          const firstVisible = sections.find((s) => visibilityMap.get(s.id));
          if (firstVisible) setActive(firstVisible.id);
        },
        { threshold: 0.05, rootMargin: "-100px 0px -55% 0px" },
      );

      observer.observe(el);
      return observer;
    });

    return () => {
      observers.forEach((o) => o?.disconnect());
    };
  }, [sections]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    // 64px marketing nav + 52px this nav + 12px gap
    const offset = 132;
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: "smooth" });
    setActive(id);
  };

  if (!sections.length) return null;

  return (
    <nav className="sticky top-16 z-30 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div ref={navRef} className="flex gap-1 py-2.5 overflow-x-auto no-scrollbar">
          {sections.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors shrink-0",
                active === id
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
