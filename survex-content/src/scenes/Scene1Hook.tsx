import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Clock, Banknote, Users, TrendingDown } from "lucide-react";
import { BRAND, SPRING_DEFAULT, SPRING_CARD } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 295;
const EXIT_START = 250;
const EXIT_END = 265;

// Headline word — punches up from below
const Word: React.FC<{ word: string; startFrame: number }> = ({ word, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - startFrame), fps, config: SPRING_DEFAULT });
  return (
    <span style={{
      display: "inline-block", fontFamily, fontSize: 90, fontWeight: 800, color: BRAND.white,
      marginRight: 22,
      translate: `0 ${interpolate(s, [0, 1], [55, 0])}px`,
      scale: String(interpolate(s, [0, 1], [0.78, 1])),
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>{word}</span>
  );
};

// "Better." in blue — same motion, different color
const WordBlue: React.FC<{ startFrame: number }> = ({ startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - startFrame), fps, config: SPRING_DEFAULT });
  const glow = interpolate(s, [0, 1], [0, 1]);
  return (
    <span style={{
      display: "inline-block", fontFamily, fontSize: 90, fontWeight: 800, color: BRAND.blue,
      marginRight: 0,
      textShadow: `0 0 ${40 * glow}px rgba(37,99,235,${0.6 * glow})`,
      translate: `0 ${interpolate(s, [0, 1], [55, 0])}px`,
      scale: String(interpolate(s, [0, 1], [0.78, 1])),
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>Better.</span>
  );
};

// Warning banner — slides in from right with spring
const PainBanner: React.FC<{
  text: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  accentColor: string;
  start: number;
  exitOpacity: number;
  index: number;
}> = ({ text, Icon, accentColor, start, exitOpacity, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_CARD });
  const float = Math.sin((frame + index * 18) / 22) * 1.8;

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      width: 730,
      borderRadius: 14,
      overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.07)",
      backgroundColor: "rgba(10,18,32,0.60)",
      backdropFilter: "blur(8px)",
      boxShadow: `0 6px 28px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.04)`,
      translate: `${interpolate(s, [0, 1], [160, 0])}px ${float}px`,
      opacity: Math.min(interpolate(s, [0, 1], [0, 1]), exitOpacity),
      scale: String(interpolate(s, [0, 1], [0.94, 1])),
    }}>
      {/* Left accent stripe */}
      <div style={{
        width: 5,
        alignSelf: "stretch",
        backgroundColor: accentColor,
        flexShrink: 0,
        boxShadow: `2px 0 12px ${accentColor}55`,
      }} />

      {/* Icon circle + text */}
      <div style={{
        display: "flex", alignItems: "center", gap: 18,
        padding: "20px 26px", flex: 1,
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: 11,
          backgroundColor: `${accentColor}1A`,
          border: `1px solid ${accentColor}33`,
          display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>
          <Icon size={22} color={accentColor} strokeWidth={2} />
        </div>
        <span style={{
          fontFamily, fontSize: 22, fontWeight: 600,
          color: "rgba(255,255,255,0.90)", lineHeight: 1.35,
        }}>{text}</span>
      </div>

      {/* Right warning indicator */}
      <div style={{
        width: 8, alignSelf: "stretch",
        background: `linear-gradient(to bottom, ${accentColor}00, ${accentColor}22, ${accentColor}00)`,
        flexShrink: 0,
      }} />
    </div>
  );
};

const PAIN_POINTS = [
  {
    text: "Chasing quotes that never come back",
    Icon: Clock,
    accent: "#F59E0B",
    start: 68,
  },
  {
    text: "Sharing bank details on WhatsApp",
    Icon: Banknote,
    accent: "#EF4444",
    start: 85,
  },
  {
    text: "Client follow-ups eating your whole day",
    Icon: Users,
    accent: "#F97316",
    start: 102,
  },
  {
    text: "No idea where your money actually went",
    Icon: TrendingDown,
    accent: "#FB7185",
    start: 118,
  },
] as const;

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const exitY = interpolate(frame, [EXIT_START, EXIT_END], [0, -18], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });

  // Thin blue rule wipes in after headline settles
  const ruleW = interpolate(frame, [52, 70], [0, 480], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  // Subtitle "Sound familiar?" fades in after rule
  const subtitleOp = interpolate(frame, [72, 86], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" glowOrigin="bottom-right" />
      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{
          justifyContent: "center", alignItems: "center", flexDirection: "column",
          gap: 0,
          padding: "0 150px",
          opacity: exitOpacity,
          translate: `0 ${exitY}px`,
        }}>
          <Audio src={staticFile("audio/scene1.mp3")} />

          {/* ── Headline: "Your Business Deserves Better." ── */}
          <div style={{
            display: "flex", flexWrap: "wrap", justifyContent: "center",
            marginBottom: 10,
          }}>
            {["Your", "Business", "Deserves"].map((w, i) =>
              <Word key={i} word={w} startFrame={8 + i * 8} />
            )}
            <WordBlue startFrame={32} />
          </div>

          {/* Blue rule */}
          <div style={{
            height: 4, width: ruleW, backgroundColor: BRAND.blue,
            borderRadius: 2, marginBottom: 8,
          }} />

          {/* "Sound familiar?" subtitle */}
          <p style={{
            fontFamily, fontSize: 24, fontWeight: 400,
            color: "rgba(255,255,255,0.45)", margin: "0 0 30px 0",
            letterSpacing: "0.02em",
            opacity: subtitleOp,
            translate: `0 ${interpolate(subtitleOp, [0, 1], [12, 0])}px`,
          }}>
            Sound familiar?
          </p>

          {/* ── Warning banners ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {PAIN_POINTS.map((p, i) => (
              <PainBanner
                key={i}
                text={p.text}
                Icon={p.Icon}
                accentColor={p.accent}
                start={p.start}
                exitOpacity={exitOpacity}
                index={i}
              />
            ))}
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
