"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const SELLER_TOUR_KEY = "survex:seller-tour:v1";

interface TourStep {
  id: string;
  target?: string; // CSS selector; omitted = centered card
  nav?: boolean; // target lives in the sidebar drawer
  title: string;
  body: string;
  placement?: "right" | "below";
  final?: boolean;
}

const STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to your Survex shop 👋",
    body: "Let's take 1 minute to show you around. You can skip anytime.",
  },
  {
    id: "checklist",
    target: '[data-tour="setup-checklist"]',
    placement: "below",
    title: "Your setup bar",
    body: "This bar shows what's left before customers can see your store. Your store stays hidden until you add at least one product, or a service with a request form.",
  },
  {
    id: "menu",
    target: '[data-tour="nav-menu"]',
    nav: true,
    title: "Menu",
    body: "Add the products and services you sell, with prices and photos.",
  },
  {
    id: "forms",
    target: '[data-tour="nav-forms"]',
    nav: true,
    title: "Forms",
    body: "Every service needs a request form. It's what customers fill in to book you. No form = the service stays hidden.",
  },
  {
    id: "chats",
    target: '[data-tour="nav-chats"]',
    nav: true,
    title: "Chats",
    body: "Customers message you here about your services.",
  },
  {
    id: "quotes",
    target: '[data-tour="nav-quotes"]',
    nav: true,
    title: "Quotes",
    body: "Send a price for a job. When they accept and pay, the money is held safely until the work is done.",
  },
  {
    id: "orders",
    target: '[data-tour="nav-orders"]',
    nav: true,
    title: "Orders",
    body: "Product orders show here. Mark them as sent when they're on the way.",
  },
  {
    id: "analytics",
    target: '[data-tour="nav-analytics"]',
    nav: true,
    title: "Analytics",
    body: "See how much you've earned and how your shop is doing.",
  },
  {
    id: "wallet",
    target: '[data-tour="nav-wallet"]',
    nav: true,
    title: "Finances",
    body: "Add your bank details here so you can get paid out.",
  },
  {
    id: "account",
    target: '[data-tour="nav-account"]',
    nav: true,
    title: "Account",
    body: "Update your business name, logo, photos and delivery settings.",
  },
  {
    id: "finish",
    final: true,
    title: "You're all set!",
    body: "Start by adding your first product or service.",
  },
];

function readDone(): boolean {
  try {
    return window.localStorage.getItem(SELLER_TOUR_KEY) === "done";
  } catch {
    return false;
  }
}

function markDone() {
  try {
    window.localStorage.setItem(SELLER_TOUR_KEY, "done");
  } catch {
    /* storage unavailable */
  }
}

const isDesktop = () =>
  typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

const PAD = 6;
const CARD_W = 340;

interface SellerTourProps {
  running: boolean;
  onRunningChange: (running: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
}

export default function SellerTour({
  running,
  onRunningChange,
  setDrawerOpen,
}: SellerTourProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [steps, setSteps] = useState<TourStep[]>(STEPS);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vp, setVp] = useState({ w: 0, h: 0 });
  const [cardH, setCardH] = useState(240);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  // Auto-start on first visit to /dashboard.
  useEffect(() => {
    if (!mounted || running || pathname !== "/dashboard" || readDone()) return;
    const t = window.setTimeout(() => onRunningChange(true), 900);
    return () => window.clearTimeout(t);
  }, [mounted, running, pathname, onRunningChange]);

  // (Re)build the step list whenever the tour starts: drop steps whose target is absent.
  useEffect(() => {
    if (!running) return;
    const available = STEPS.filter(
      (s) => !s.target || document.querySelector(s.target),
    );
    setSteps(available);
    setIndex(0);
    setRect(null);
  }, [running]);

  const step = steps[Math.min(index, steps.length - 1)];

  const finish = useCallback(() => {
    markDone();
    setDrawerOpen(false);
    onRunningChange(false);
  }, [onRunningChange, setDrawerOpen]);

  const measure = useCallback(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
    if (!step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect(r.width > 0 && r.height > 0 ? r : null);
  }, [step]);

  // Per-step: drawer handling, scroll into view, measure.
  useEffect(() => {
    if (!running || !step) return;
    let cancelled = false;
    const timers: number[] = [];
    const mobile = !isDesktop();
    setRect(null);

    if (mobile) setDrawerOpen(!!step.nav);

    const settle = mobile ? 260 : 0; // drawer slide is ~200ms
    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        if (step.target) {
          const el = document.querySelector(step.target);
          el?.scrollIntoView({ block: "center", inline: "nearest" });
        }
        measure();
        // re-measure once more after scrolling settles
        timers.push(window.setTimeout(() => !cancelled && measure(), 120));
      }, settle),
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [running, step, setDrawerOpen, measure]);

  // Track viewport changes.
  useEffect(() => {
    if (!running) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [running, measure]);

  // Keep card height fresh for clamping.
  useLayoutEffect(() => {
    if (running && cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [running, index, rect]);

  // Focus Next each step.
  useEffect(() => {
    if (running) nextRef.current?.focus({ preventScroll: true });
  }, [running, index]);

  const isLast = index >= steps.length - 1;
  const goNext = useCallback(() => {
    if (isLast) finish();
    else setIndex((i) => i + 1);
  }, [isLast, finish]);
  const goBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, finish, goNext, goBack]);

  if (!mounted || !running || !step) return null;

  const desktop = vp.w >= 1024;
  const margin = 16;

  // Card positioning
  let cardStyle: React.CSSProperties | undefined;
  let cardClass = "";
  if (desktop && !step.final && rect) {
    let left: number;
    let top: number;
    if (step.placement === "below") {
      left = rect.left;
      top = rect.bottom + PAD + 12;
      if (top + cardH > vp.h - margin) top = Math.max(margin, rect.top - PAD - 12 - cardH);
    } else {
      left = rect.right + PAD + 16;
      top = rect.top + rect.height / 2 - cardH / 2;
    }
    left = Math.min(Math.max(margin, left), vp.w - CARD_W - margin);
    top = Math.min(Math.max(margin, top), vp.h - cardH - margin);
    cardStyle = { left, top, width: CARD_W };
    cardClass = "fixed";
  } else if (desktop) {
    cardStyle = { width: CARD_W };
    cardClass = "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2";
  } else {
    // Bottom sheet; flip to top if the spotlight would sit behind it.
    const targetLow = rect && rect.top + rect.height / 2 > vp.h / 2;
    cardClass = cn(
      "fixed inset-x-4 mx-auto max-w-md",
      step.final || !rect
        ? "bottom-4"
        : targetLow
          ? "top-16"
          : "bottom-4",
    );
  }

  const centered = !rect;
  const titleId = "seller-tour-title";

  return (
    <div className="fixed inset-0 z-[100]">
      {/* Click shield + dim layer */}
      <div
        className={cn("absolute inset-0", centered && "bg-slate-900/60")}
        aria-hidden="true"
      />
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-xl ring-2 ring-white transition-all duration-200"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(15,23,42,.6)",
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "rounded-xl border border-slate-200 bg-white p-5 shadow-xl",
          cardClass,
        )}
        style={cardStyle}
      >
        <div className="mb-3 h-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </div>
        <p className="mb-1 text-xs font-medium text-slate-500">
          {index + 1} of {steps.length}
        </p>
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {step.title}
        </h2>
        <p className="mt-1 text-base leading-relaxed text-slate-700">{step.body}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {step.final ? (
            <>
              <Button
                ref={nextRef}
                className="h-11 flex-1 text-base"
                onClick={() => {
                  finish();
                  router.push("/dashboard/menu");
                }}
              >
                Add to my menu
              </Button>
              <Button
                variant="outline"
                className="h-11 px-5 text-base"
                onClick={finish}
              >
                Done
              </Button>
            </>
          ) : (
            <>
              {index > 0 && (
                <Button
                  variant="outline"
                  className="h-11 px-5 text-base"
                  onClick={goBack}
                >
                  Back
                </Button>
              )}
              <Button
                ref={nextRef}
                className="h-11 flex-1 text-base"
                onClick={goNext}
              >
                {isLast ? "Done" : "Next"}
              </Button>
            </>
          )}
        </div>
        {!step.final && (
          <button
            type="button"
            onClick={finish}
            className="mt-3 block min-h-10 w-full text-center text-sm font-medium text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
          >
            Skip tour
          </button>
        )}
      </div>
    </div>
  );
}
