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
import { ShoppingBag, Scissors } from "lucide-react";
import { BRAND, SPRING_CARD, SPRING_DEFAULT } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 285;
const EXIT_START = 245;
const EXIT_END = 260;

const springEl = (frame: number, fps: number, startFrame: number, cfg: { stiffness?: number; damping?: number; mass?: number } = SPRING_DEFAULT) =>
  spring({ frame: Math.max(0, frame - startFrame), fps, config: cfg });

const Card: React.FC<{
  start: number;
  IconComponent: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  biz: string; title: string;
  price: string; badge: string; badgeBg: string; badgeColor: string;
  floatPhase: number;
}> = ({ start, IconComponent, biz, title, price, badge, badgeBg, badgeColor, floatPhase }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = springEl(frame, fps, start, SPRING_CARD);
  const float = Math.sin((frame + floatPhase) / 22) * 3;
  const localF = Math.max(0, frame - start);
  const badgePulse = interpolate(localF, [22, 31, 40], [1, 1.08, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitX = interpolate(frame, [EXIT_START, EXIT_END], [0, 60], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{
      width: 460,
      borderRadius: 20,
      border: "1px solid #E5E7EB",
      boxShadow: "0 8px 32px rgba(0,0,0,0.10)",
      overflow: "hidden",
      backgroundColor: BRAND.white,
      translate: `${exitX}px ${interpolate(s, [0, 1], [90, 0]) + float}px`,
      opacity: Math.min(interpolate(s, [0, 1], [0, 1]), exitOpacity),
      scale: String(interpolate(s, [0, 1], [0.9, 1])),
    }}>
      {/* Image area — blueLight block, full width × 180px */}
      <div style={{
        width: "100%", height: 180,
        backgroundColor: BRAND.blueLight,
        display: "flex", alignItems: "center", justifyContent: "center",
        color: BRAND.blue,
      }}>
        <IconComponent size={52} color={BRAND.blue} strokeWidth={1.5} />
      </div>

      {/* Card body */}
      <div style={{ padding: 24 }}>
        <div style={{ fontFamily, fontSize: 15, color: BRAND.gray, marginBottom: 6 }}>{biz}</div>
        <div style={{ fontFamily, fontSize: 20, fontWeight: 600, color: BRAND.textDark, marginBottom: 14 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontFamily, fontSize: 24, fontWeight: 800, color: BRAND.textDark }}>{price}</span>
          <span style={{
            fontFamily, fontSize: 14, fontWeight: 600,
            color: badgeColor, backgroundColor: badgeBg,
            borderRadius: 999, padding: "6px 16px",
            scale: String(badgePulse), display: "inline-block",
          }}>{badge}</span>
        </div>
      </div>
    </div>
  );
};

export const Scene2Listings: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const mkS = (start: number) => springEl(frame, fps, start);
  const textEl = (start: number) => ({
    opacity: interpolate(mkS(start), [0, 1], [0, 1]),
    translate: `0 ${interpolate(mkS(start), [0, 1], [30, 0])}px`,
    scale: String(interpolate(mkS(start), [0, 1], [0.9, 1])),
  });

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitXLeft = interpolate(frame, [EXIT_START, EXIT_END], [0, -50], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="light" />
      <CameraPush durationInFrames={DURATION}>
        {/* justifyContent: center pulls both columns toward the middle */}
        <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", padding: "0 60px", gap: 32 }}>
          <Sequence from={25}><Audio src={staticFile("audio/scene2.mp3")} /></Sequence>

          {/* Left text column */}
          <div style={{
            width: 620, flexShrink: 0, display: "flex", flexDirection: "column", gap: 28,
            opacity: exitOpacity, translate: `${exitXLeft}px 0`,
          }}>
            {/* "LIST YOUR BUSINESS" — prominent blue pill badge */}
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              backgroundColor: BRAND.blue, borderRadius: 999,
              padding: "12px 28px", alignSelf: "flex-start",
              ...textEl(10),
            }}>
              <ShoppingBag size={22} color={BRAND.white} strokeWidth={2} />
              <span style={{
                fontFamily, fontSize: 20, fontWeight: 700, color: BRAND.white,
                letterSpacing: "0.07em", textTransform: "uppercase",
              }}>List Your Business</span>
            </div>

            {/* Headline — 72px 800 */}
            <h2 style={{
              fontFamily, fontSize: 72, fontWeight: 800, color: BRAND.textDark,
              margin: 0, lineHeight: 1.08,
              ...textEl(18),
            }}>
              Products.<br />Services.<br />Both.
            </h2>

            {/* Body — 24px */}
            <p style={{
              fontFamily, fontSize: 24, color: BRAND.gray,
              margin: 0, lineHeight: 1.55,
              ...textEl(28),
            }}>
              Set up your listings in minutes —<br />add photos, pricing, and go live.
            </p>
          </div>

          {/* Right card column — 460px wide cards, 20px gap */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Card 1: Product — GREEN "In Stock", ShoppingBag icon */}
            <Card
              start={25} IconComponent={ShoppingBag} biz="Nandi's Beauty Studio"
              title="Shea Butter Body Lotion" price="R 180"
              badge="In Stock" badgeBg={BRAND.greenLight} badgeColor={BRAND.green}
              floatPhase={0}
            />
            {/* Card 2: Service — BLUE "Book Now", Scissors icon */}
            <Card
              start={50} IconComponent={Scissors} biz="Nandi's Beauty Studio"
              title="Knotless Braids (Full Head)" price="from R 450"
              badge="Book Now" badgeBg={BRAND.blueLight} badgeColor={BRAND.blue}
              floatPhase={40}
            />
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
