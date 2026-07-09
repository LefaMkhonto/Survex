import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BRAND, SPRING_DEFAULT, SPRING_STAMP } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 160;

export const Scene8CTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // LIGHT scene — offWhite bg, logo renders normally (no white filter)

  // Logo reveal: f1160=local5 to f1195=local40, stamp spring (180/8)
  const logoS = spring({ frame: Math.max(0, frame - 5), fps, config: SPRING_STAMP });
  const logoScale = interpolate(logoS, [0, 1], [0.6, 1]);
  const logoRotate = interpolate(logoS, [0, 1], [-4, 0]);
  const logoOpacity = interpolate(logoS, [0, 1], [0, 1]);
  const logoFloat = Math.sin(frame / 20) * 3;

  // BLUE rule — 4px, f1200=local45, 0→560px
  const ruleW = interpolate(frame, [45, 78], [0, 560], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  // "survex.co.za" — 36px blue, f1215=local60
  const urlS = spring({ frame: Math.max(0, frame - 60), fps, config: SPRING_DEFAULT });

  // Tagline — 24px gray, f1235=local80
  const taglineOpacity = interpolate(frame, [80, 95], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });


  return (
    <AbsoluteFill>
      {/* LIGHT background — offWhite + large blue blobs */}
      <AmbientBackground variant="light" />

      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 28 }}>
          <Sequence from={25}><Audio src={staticFile("audio/scene8.mp3")} /></Sequence>

          {/* Logo — 240px tall, NO white filter (light bg, black text is legible) */}
          <div style={{
            scale: String(logoScale),
            rotate: `${logoRotate}deg`,
            opacity: logoOpacity,
            translate: `0 ${logoFloat}px`,
          }}>
            <Img src={staticFile("survex_logo.png")} style={{ height: 240, width: "auto" }} />
          </div>

          {/* BLUE rule — 4px, 0→560px */}
          <div style={{ height: 4, width: ruleW, backgroundColor: BRAND.blue, borderRadius: 2 }} />

          {/* "survex.co.za" — 36px 400 BLUE */}
          <div style={{
            fontFamily, fontSize: 36, fontWeight: 400, color: BRAND.blue,
            translate: `0 ${interpolate(urlS, [0, 1], [20, 0])}px`,
            opacity: interpolate(urlS, [0, 1], [0, 1]),
          }}>
            survex.co.za
          </div>

          {/* "Built for South African small businesses." — 24px 400 gray */}
          <div style={{
            fontFamily, fontSize: 24, fontWeight: 400, color: BRAND.gray,
            opacity: taglineOpacity,
          }}>
            Built for South African small businesses.
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
