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
import { BRAND, SPRING_CARD } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 280;
const EXIT_START = 240;
const EXIT_END = 255;

// Metric card — 340px × 180px, 28px padding, 16px border-radius
const MetricCard: React.FC<{
  label: string;
  renderValue: (frame: number) => string;
  valueColor: string;
  upArrow?: boolean;
  start: number;
  floatPhase: number;
}> = ({ label, renderValue, valueColor, upArrow, start, floatPhase }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_CARD });
  const float = Math.sin((frame + floatPhase) / 22) * 2;
  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitY = interpolate(frame, [EXIT_START, EXIT_END], [0, -20], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{
      width: 340, height: 180, backgroundColor: BRAND.white,
      borderRadius: 16, border: "1px solid #E5E7EB",
      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
      padding: 28, boxSizing: "border-box",
      display: "flex", flexDirection: "column", justifyContent: "space-between",
      translate: `0 ${interpolate(s, [0, 1], [80, float]) + exitY}px`,
      opacity: Math.min(interpolate(s, [0, 1], [0, 1]), exitOpacity),
      scale: String(interpolate(s, [0, 1], [0.92, 1])),
    }}>
      <div style={{ fontFamily, fontSize: 15, color: BRAND.gray, textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontFamily, fontSize: 44, fontWeight: 800, color: valueColor }}>{renderValue(frame)}</span>
        {upArrow && <span style={{ fontSize: 20, color: valueColor }}>↑</span>}
      </div>
    </div>
  );
};

// Bar chart: 5 bars × 120px wide, 20px gap, 200px tall, BLUE bars on blueLight track
const BAR_RATIOS = [0.45, 0.58, 0.72, 0.65, 0.88];
const BAR_MAX_H = 200;
const BAR_W = 120;

const Bar: React.FC<{ index: number; ratio: number; start: number }> = ({ index, ratio, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: { stiffness: 90, damping: 10 } });
  const h = interpolate(s, [0, 1], [0, BAR_MAX_H * ratio]);
  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitH = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, opacity: exitOpacity }}>
      {/* Track */}
      <div style={{
        width: BAR_W, height: BAR_MAX_H, backgroundColor: BRAND.blueLight,
        borderRadius: 8, display: "flex", alignItems: "flex-end", overflow: "hidden",
        scale: `1 ${exitH}`, transformOrigin: "bottom",
      }}>
        {/* BLUE fill */}
        <div style={{ width: "100%", height: h, backgroundColor: BRAND.blue, borderRadius: "8px 8px 0 0" }} />
      </div>
      <span style={{ fontFamily, fontSize: 14, color: BRAND.gray }}>{`Wk${index + 1}`}</span>
    </div>
  );
};

export const Scene6Analytics: React.FC = () => {
  const frame = useCurrentFrame();

  // Revenue counter — GREEN, 0→R24,800 (f850=local10 to f900=local60)
  const revVal = (f: number) => {
    const v = Math.floor(interpolate(f, [10, 60], [0, 24800], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    return `R${v.toLocaleString()}`;
  };
  // Orders counter — 0→47
  const ordersVal = (f: number) =>
    String(Math.floor(interpolate(f, [23, 70], [0, 47], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));

  // Tagline: f975=local135
  const taglineOpacity = interpolate(frame, [135, 150], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const exitOpacityText = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="light" />
      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 40, padding: "0 80px" }}>
          <Sequence from={20}><Audio src={staticFile("audio/scene6.mp3")} /></Sequence>

          {/* Three metric cards — f850/863/876 = local 10/23/36, 24px gap */}
          <div style={{ display: "flex", flexDirection: "row", gap: 24 }}>
            {/* Revenue — GREEN (money) */}
            <MetricCard label="Monthly Revenue" renderValue={revVal} valueColor={BRAND.green} upArrow={true} start={10} floatPhase={0} />
            {/* Orders — textDark */}
            <MetricCard label="Orders This Month" renderValue={ordersVal} valueColor={BRAND.textDark} start={23} floatPhase={30} />
            {/* Rating — amber */}
            <MetricCard label="Avg Rating" renderValue={() => "4.8 ★"} valueColor={BRAND.amber} start={36} floatPhase={60} />
          </div>

          {/* Bar chart — 900px wide container, 5 bars × 120px, f905=local65 */}
          <div style={{ display: "flex", flexDirection: "row", gap: 20, alignItems: "flex-end", width: 900, justifyContent: "center" }}>
            {BAR_RATIOS.map((r, i) => <Bar key={i} index={i} ratio={r} start={65 + i * 8} />)}
          </div>

          {/* "Your business, by the numbers." — 26px 600 textDark, local 135 */}
          <div style={{
            fontFamily, fontSize: 26, fontWeight: 600, color: BRAND.textDark, textAlign: "center",
            opacity: Math.min(taglineOpacity, exitOpacityText),
            translate: `0 ${Math.sin(frame / 20) * 2}px`,
          }}>
            Your business, by the numbers.
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
