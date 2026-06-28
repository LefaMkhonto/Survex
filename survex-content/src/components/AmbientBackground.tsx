import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BRAND } from "../brand";

interface Props {
  variant: "dark" | "light";
  glowOrigin?: "bottom-right" | "left-right" | "bottom-left" | "center";
}

// Light: large blue blobs (500-800px) filling corners so background reads as a living blue gradient field
const LIGHT_BLOBS = [
  { baseX: 8,  baseY: 12,  w: 750, h: 600, phase: 0  },
  { baseX: 75, baseY: 5,   w: 680, h: 580, phase: 55 },
  { baseX: 60, baseY: 70,  w: 800, h: 650, phase: 110 },
  { baseX: 5,  baseY: 72,  w: 600, h: 520, phase: 30 },
];

export const AmbientBackground: React.FC<Props> = ({ variant, glowOrigin = "bottom-right" }) => {
  const frame = useCurrentFrame();

  if (variant === "dark") {
    const t = frame / 180;
    const baseX =
      glowOrigin === "bottom-right" ? 78 :
      glowOrigin === "bottom-left"  ? 22 :
      glowOrigin === "left-right"   ? 50 : 50;
    const baseY = glowOrigin === "center" ? 50 : 68;

    // Primary large glow — 1200px, blue
    const cx1 = baseX + Math.sin(t * Math.PI * 2) * 18;
    const cy1 = baseY + Math.cos(t * Math.PI * 2) * 12;

    // Secondary glow — 900px, offset
    const cx2 = (100 - baseX) + Math.sin(t * Math.PI * 2 + 1.2) * 14;
    const cy2 = (100 - baseY) + Math.cos(t * Math.PI * 2 + 1.2) * 10;

    return (
      <AbsoluteFill style={{ backgroundColor: BRAND.navy }}>
        <div style={{
          position: "absolute", inset: 0,
          background: `radial-gradient(ellipse 1200px 960px at ${cx1}% ${cy1}%, ${BRAND.blueGlow} 0%, transparent 65%)`,
        }} />
        <div style={{
          position: "absolute", inset: 0,
          background: `radial-gradient(ellipse 900px 720px at ${cx2}% ${cy2}%, rgba(37,99,235,0.15) 0%, transparent 60%)`,
        }} />
      </AbsoluteFill>
    );
  }

  // Light variant: large soft blue blobs filling the frame
  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.offWhite }}>
      {LIGHT_BLOBS.map((b, i) => {
        const drift = frame / (170 + i * 30);
        const x = b.baseX + Math.sin(drift * Math.PI * 2) * 5;
        const y = b.baseY + Math.cos(drift * Math.PI * 2 + b.phase * 0.01) * 4;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${x}%`,
              top: `${y}%`,
              width: b.w,
              height: b.h,
              borderRadius: "50%",
              backgroundColor: BRAND.blueLight,
              opacity: 0.16 + (i % 2) * 0.04,
              filter: "blur(90px)",
              transform: "translate(-50%, -50%)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
