import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Lock } from "lucide-react";
import { BRAND, SPRING_DEFAULT } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 340;
const EXIT_START = 300;
const EXIT_END = 315;

// f592 global = local 592-495 = 97
// "Funds Released" pill + oval must NOT exist before local frame 97
const FUNDS_RELEASED_LOCAL = 97;

const Word: React.FC<{ word: string; start: number }> = ({ word, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: { stiffness: 140, damping: 11 } });
  return (
    <span style={{
      display: "inline-block", fontFamily, fontSize: 84, fontWeight: 800, color: BRAND.textDark, marginRight: 22,
      translate: `0 ${interpolate(s, [0, 1], [40, 0])}px`,
      scale: String(interpolate(s, [0, 1], [0.85, 1])),
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>{word}</span>
  );
};

// Pills: 220px wide × 64px tall, 18px 600 text
const Pill: React.FC<{
  label: string; bg: string; color: string; border?: string;
  start: number; fromLeft?: boolean; floatPhase?: number;
}> = ({ label, bg, color, border, start, fromLeft, floatPhase = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_DEFAULT });
  const float = Math.sin((frame + floatPhase) / 22) * 2;
  return (
    <div style={{
      backgroundColor: bg, border: border ? `1px solid ${border}` : "none",
      borderRadius: 999, width: 220, height: 64,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily, fontSize: 18, fontWeight: 600, color,
      translate: `${interpolate(s, [0, 1], [fromLeft ? -60 : 0, 0])}px ${float}px`,
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>{label}</div>
  );
};

// Arrow: 60px long, 2px stroke, draws via width interpolation
const DrawArrow: React.FC<{ start: number }> = ({ start }) => {
  const frame = useCurrentFrame();
  const w = interpolate(frame, [start, start + 15], [0, 60], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  return (
    <div style={{ display: "flex", alignItems: "center", overflow: "hidden", width: w, opacity: w > 2 ? 1 : 0 }}>
      <div style={{ height: 2, flex: 1, backgroundColor: BRAND.gray }} />
      <span style={{ color: BRAND.gray, fontSize: 20, flexShrink: 0 }}>→</span>
    </div>
  );
};

// Gated: returns null before local frame 97 (fix #3)
const FundsReleasedPill: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame < FUNDS_RELEASED_LOCAL) return null;

  const localF = frame - FUNDS_RELEASED_LOCAL;
  const s = spring({ frame: localF, fps, config: SPRING_DEFAULT });
  const float = Math.sin(frame / 22 + 40) * 2;

  // Expanding ring burst: enters after pill settles (~20f later)
  const ringS = spring({ frame: Math.max(0, localF - 20), fps, config: { stiffness: 60, damping: 20 } });
  const ringScale = interpolate(ringS, [0, 1], [1, 2.5]);
  const ringOpacity = interpolate(ringS, [0, 1], [0.8, 0]);

  // Steady thin oval (2px green stroke) after burst fades
  const steadyOvalOpacity = interpolate(localF, [38, 52], [0, 0.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {/* Expanding ring */}
      <div style={{
        position: "absolute", width: 220, height: 64, borderRadius: 999,
        border: `3px solid ${BRAND.green}`,
        scale: String(ringScale), opacity: ringOpacity, pointerEvents: "none",
      }} />
      {/* Steady oval */}
      <div style={{
        position: "absolute", width: 232, height: 76, borderRadius: 999,
        border: `2px solid ${BRAND.green}`,
        opacity: steadyOvalOpacity, translate: `0 ${float}px`, pointerEvents: "none",
      }} />
      {/* GREEN pill */}
      <div style={{
        backgroundColor: BRAND.green, borderRadius: 999, width: 220, height: 64,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily, fontSize: 18, fontWeight: 600, color: BRAND.white,
        translate: `0 ${interpolate(s, [0, 1], [20, 0]) + float}px`,
        opacity: interpolate(s, [0, 1], [0, 1]),
        scale: String(interpolate(s, [0, 1], [0.85, 1])),
      }}>
        Funds Released ✓
      </div>
    </div>
  );
};

export const Scene4Escrow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Lock icon: f630 = local 135
  const lockS = spring({ frame: Math.max(0, frame - 135), fps, config: SPRING_DEFAULT });
  // Support text: f640 = local 145
  const supportOpacity = interpolate(frame, [145, 160], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitScale = interpolate(frame, [EXIT_START, EXIT_END], [1, 0.95], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="light" />
      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{
          justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 48,
          opacity: exitOpacity, scale: String(exitScale),
        }}>
          <Sequence from={20}><Audio src={staticFile("audio/scene4.mp3")} /></Sequence>

          {/* "Your money is safe." — 84px, f505=local10, stagger 10f */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
            {["Your", "money", "is", "safe."].map((w, i) =>
              <Word key={i} word={w} start={10 + i * 10} />)}
          </div>

          {/* Escrow flow — pills + arrows */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* AMBER: f545=local50 */}
            <Pill label="Payment Held" bg={BRAND.amberBg} color="#92400E" border={BRAND.amber} start={50} fromLeft={true} floatPhase={0} />
            {/* Arrow: f562=local67 */}
            <DrawArrow start={67} />
            {/* navyMid: f568=local73 */}
            <Pill label="Work Delivered" bg={BRAND.navyMid} color={BRAND.white} border="rgba(255,255,255,0.15)" start={73} floatPhase={20} />
            {/* Arrow: f585=local90 */}
            <DrawArrow start={90} />
            {/* GREEN — gated to local 97 */}
            <FundsReleasedPill />
          </div>

          {/* Lock icon — Lucide Lock, local 135 */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            color: BRAND.blue,
            translate: `0 ${interpolate(lockS, [0, 1], [20, 0]) + Math.sin(frame / 20) * 3}px`,
            opacity: interpolate(lockS, [0, 1], [0, 1]),
            scale: String(interpolate(lockS, [0, 1], [0.7, 1])),
          }}>
            <Lock size={52} strokeWidth={1.5} color={BRAND.blue} />
          </div>

          {/* Support text — 18px gray + 22px 600, local 145, 40px gap between lines */}
          <div style={{
            textAlign: "center", opacity: Math.min(supportOpacity, exitOpacity),
            display: "flex", flexDirection: "column", gap: 40,
          }}>
            <div style={{ fontFamily, fontSize: 18, color: BRAND.gray }}>Powered by TradeSafe escrow</div>
            <div style={{ fontFamily, fontSize: 22, fontWeight: 600, color: BRAND.textDark }}>Buyers and sellers protected — always.</div>
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
