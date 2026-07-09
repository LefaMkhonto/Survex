import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Check } from "lucide-react";
import { BRAND, SPRING_IMPACT } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 195;
const EXIT_START = 150;
const EXIT_END = 165;

// 100px 800 white, biggest overshoot (SPRING_IMPACT: 150/9)
const Word: React.FC<{ word: string; start: number }> = ({ word, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_IMPACT });
  return (
    <span style={{
      display: "inline-block", fontFamily, fontSize: 100, fontWeight: 800, color: BRAND.white, marginRight: 28,
      translate: `0 ${interpolate(s, [0, 1], [40, 0])}px`,
      scale: String(interpolate(s, [0, 1], [0.85, 1])),
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>{word}</span>
  );
};

// Centered check items — slides in from left, settles at center
const CheckItem: React.FC<{ text: string; start: number; floatPhase: number }> = ({ text, start, floatPhase }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: { stiffness: 110, damping: 13 } });
  const float = Math.sin((frame + floatPhase) / 22) * 2;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 20,
      translate: `${interpolate(s, [0, 1], [-80, 0])}px ${float}px`,
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>
      {/* BLUE Check icon from lucide-react */}
      <div style={{ flexShrink: 0, color: BRAND.blue, display: "flex", alignItems: "center" }}>
        <Check size={36} strokeWidth={3} color={BRAND.blue} />
      </div>
      <span style={{ fontFamily, fontSize: 30, fontWeight: 400, color: BRAND.white }}>{text}</span>
    </div>
  );
};

export const Scene7Free: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeS = spring({ frame: Math.max(0, frame - 90), fps, config: SPRING_IMPACT });
  const badgePulse = 1 + Math.sin(frame / 18) * 0.025;

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitY = interpolate(frame, [EXIT_START, EXIT_END], [0, -20], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" glowOrigin="center" />
      <CameraPush durationInFrames={DURATION}>
        {/* alignItems: center centers everything horizontally */}
        <AbsoluteFill style={{
          justifyContent: "center", alignItems: "center", flexDirection: "column",
          padding: "0 140px",
          opacity: exitOpacity, translate: `0 ${exitY}px`,
        }}>
          <Sequence from={20}><Audio src={staticFile("audio/scene7.mp3")} /></Sequence>

          {/* "Completely free." — centered, local 10, stagger 12f */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", marginBottom: 56 }}>
            {["Completely", "free."].map((w, i) => <Word key={i} word={w} start={10 + i * 12} />)}
          </div>

          {/* Check items — centered, local 45/60, 32px gap */}
          <div style={{ display: "flex", flexDirection: "column", gap: 32, alignItems: "center", marginBottom: 60 }}>
            <CheckItem text="No monthly fees" start={45} floatPhase={0} />
            <CheckItem text="No hidden costs" start={60} floatPhase={20} />
          </div>

          {/* BLUE pill — local 90 */}
          <div style={{
            backgroundColor: BRAND.blue, borderRadius: 999,
            padding: "18px 48px",
            fontFamily, fontSize: 20, fontWeight: 600, color: BRAND.white,
            scale: String(Math.min(interpolate(badgeS, [0, 1], [0.7, 1]), 1) * badgePulse),
            opacity: interpolate(badgeS, [0, 1], [0, 1]),
          }}>
            Join Free Today →
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
