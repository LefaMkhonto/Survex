import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div
      style={{ backgroundColor: "#0f1729" }}
      className="relative min-h-screen overflow-hidden flex items-center justify-center px-4"
    >
      {/* Dot grid background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      {/* Radial glow */}
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(ellipse, #3b82f6 0%, transparent 70%)" }}
      />

      <div className="relative max-w-lg mx-auto text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/8 border border-white/12 mb-8">
          <Compass className="w-7 h-7 text-blue-300" />
        </div>

        <h1 className="font-sans text-7xl sm:text-8xl font-extrabold tracking-tighter leading-none mb-6">
          <span className="bg-gradient-to-r from-blue-400 via-blue-300 to-sky-200 bg-clip-text text-transparent">
            404
          </span>
        </h1>

        <p className="text-lg sm:text-xl text-slate-300 mb-10 leading-relaxed">
          This page wandered off the map. It might have moved, been removed, or
          never existed.
        </p>

        <div className="flex flex-col sm:flex-row sm:justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="rounded-full px-8 py-6 text-base font-bold bg-blue-500 hover:bg-blue-400 text-white shadow-xl shadow-blue-500/40 hover:shadow-blue-400/50 ring-2 ring-blue-400/30 hover:ring-blue-300/50 transition-all"
          >
            <Link href="/">Back to home</Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="lg"
            className="rounded-full px-8 py-6 text-base text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all"
          >
            <Link href="/browse">Browse businesses →</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
