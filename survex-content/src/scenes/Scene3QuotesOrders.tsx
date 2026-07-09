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
import {
  ClipboardList, CheckCircle2, CreditCard,
  ShoppingCart, Package, Banknote, ArrowDown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BRAND, SPRING_DEFAULT } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 280;
const EXIT_START = 240;
const EXIT_END = 255;

// mirror=true  → icon on RIGHT (Services column faces divider)
// mirror=false → icon on LEFT  (Products column faces divider)
const Step: React.FC<{
  Icon: LucideIcon;
  text: string;
  start: number;
  mirror: boolean;
  floatPhase: number;
}> = ({ Icon, text, start, mirror, floatPhase }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_DEFAULT });
  const float = Math.sin((frame + floatPhase) / 22) * 2;
  const localF = Math.max(0, frame - start);
  const pulse = interpolate(localF, [20, 29, 38], [1, 1.1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{
      display: "flex",
      flexDirection: mirror ? "row-reverse" : "row",
      alignItems: "center",
      gap: 24,
      height: 88,
      translate: `${interpolate(s, [0, 1], [mirror ? 80 : -80, 0])}px ${float}px`,
      opacity: interpolate(s, [0, 1], [0, 1]),
    }}>
      {/* BLUE circle — 72px, icon faces inward toward divider */}
      <div style={{
        width: 72, height: 72, borderRadius: "50%", backgroundColor: BRAND.blue,
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
        scale: String(pulse),
        boxShadow: `0 0 0 6px rgba(37,99,235,0.18)`,
      }}>
        <Icon size={30} color={BRAND.white} strokeWidth={1.5} />
      </div>
      <span style={{ fontFamily, fontSize: 28, color: BRAND.white, fontWeight: 500 }}>{text}</span>
    </div>
  );
};

// Arrow that appears between steps, aligned under the icon circle
const StepArrow: React.FC<{ start: number; mirror: boolean }> = ({ start, mirror }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [start, start + 10], [0, 0.45], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  // Center the arrow under the 72px icon: (72 - 22) / 2 = 25px offset
  return (
    <div style={{
      display: "flex",
      justifyContent: mirror ? "flex-end" : "flex-start",
      paddingLeft: mirror ? 0 : 25,
      paddingRight: mirror ? 25 : 0,
      height: 24, alignItems: "center", opacity,
    }}>
      <ArrowDown size={22} color="rgba(255,255,255,0.40)" strokeWidth={2} />
    </div>
  );
};

// Column header with centered label + blue accent bar
const ColumnHeader: React.FC<{ label: string; start: number; exitOpacity: number }> = ({ label, start, exitOpacity }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_DEFAULT });
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 20,
      opacity: Math.min(interpolate(s, [0, 1], [0, 1]), exitOpacity),
      translate: `0 ${interpolate(s, [0, 1], [-20, 0])}px`,
    }}>
      <div style={{ fontFamily, fontSize: 30, fontWeight: 700, color: BRAND.white, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
        {label}
      </div>
      <div style={{ width: 48, height: 4, backgroundColor: BRAND.blue, borderRadius: 2 }} />
    </div>
  );
};

export const Scene3QuotesOrders: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Vertical divider: 0→360px spring at local 10
  const divS = spring({ frame: Math.max(0, frame - 10), fps, config: SPRING_DEFAULT });
  const divH = interpolate(divS, [0, 1], [0, 360]);

  // Tagline: local 80
  const taglineS = spring({ frame: Math.max(0, frame - 80), fps, config: SPRING_DEFAULT });

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitXL = interpolate(frame, [EXIT_START, EXIT_END], [0, -60], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitXR = interpolate(frame, [EXIT_START, EXIT_END], [0, 60], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" glowOrigin="left-right" />
      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", padding: "0 60px" }}>
          <Sequence from={20}><Audio src={staticFile("audio/scene3.mp3")} /></Sequence>

          <div style={{ display: "flex", flexDirection: "row", width: "100%", alignItems: "flex-start", marginBottom: 44 }}>

            {/* LEFT — SERVICES column (mirror: icon on right, facing divider) */}
            <div style={{ flex: 1, opacity: exitOpacity, translate: `${exitXL}px 0` }}>
              <ColumnHeader label="Services" start={8} exitOpacity={exitOpacity} />
              {/* Steps slide in from right (mirror), local 20/32/44 */}
              <Step Icon={ClipboardList} text="Send a quote"     start={20} mirror={true} floatPhase={0} />
              <StepArrow start={28} mirror={true} />
              <Step Icon={CheckCircle2} text="Customer accepts"  start={32} mirror={true} floatPhase={15} />
              <StepArrow start={40} mirror={true} />
              <Step Icon={CreditCard}  text="Get paid securely"  start={44} mirror={true} floatPhase={30} />
            </div>

            {/* Divider */}
            <div style={{
              width: 2, height: divH, backgroundColor: "rgba(255,255,255,0.18)",
              marginTop: 74, flexShrink: 0, marginLeft: 40, marginRight: 40,
            }} />

            {/* RIGHT — PRODUCTS column (normal: icon on left, facing divider) */}
            <div style={{ flex: 1, opacity: exitOpacity, translate: `${exitXR}px 0` }}>
              <ColumnHeader label="Products" start={8} exitOpacity={exitOpacity} />
              {/* Steps slide in from left (normal), local 26/38/50 */}
              <Step Icon={ShoppingCart} text="Customer orders"   start={26} mirror={false} floatPhase={10} />
              <StepArrow start={34} mirror={false} />
              <Step Icon={Package}      text="You fulfill"       start={38} mirror={false} floatPhase={25} />
              <StepArrow start={46} mirror={false} />
              <Step Icon={Banknote}     text="Payment released"  start={50} mirror={false} floatPhase={40} />
            </div>
          </div>

          {/* Tagline — 36px 600 white, local 80 */}
          <div style={{
            fontFamily, fontSize: 36, fontWeight: 600, color: BRAND.white, textAlign: "center",
            opacity: Math.min(interpolate(taglineS, [0, 1], [0, 1]), exitOpacity),
            translate: `0 ${interpolate(taglineS, [0, 1], [20, 0]) + Math.sin(frame / 20) * 2}px`,
          }}>
            One platform. Both flows.
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
