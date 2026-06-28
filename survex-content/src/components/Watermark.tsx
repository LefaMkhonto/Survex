import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SPRING_DEFAULT } from "../brand";

interface Props {
  entranceFrame?: number;
  totalFrames: number;
  bigLogoFrame: number;
  /** Whether the current frame is on a dark scene — applies white filter so black-text logo is visible */
  isDark: boolean;
}

export const Watermark: React.FC<Props> = ({
  entranceFrame = 0,
  totalFrames: _totalFrames,
  bigLogoFrame,
  isDark,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entranceS = spring({ frame: Math.max(0, frame - entranceFrame), fps, config: SPRING_DEFAULT });
  const entranceScale = interpolate(entranceS, [0, 1], [0.8, 1]);
  const entranceOpacity = interpolate(entranceS, [0, 1], [0, 0.9]);

  const exitOpacity = interpolate(frame, [bigLogoFrame, bigLogoFrame + 20], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  const opacity = Math.min(entranceOpacity, exitOpacity);

  // On dark scenes: invert the black logo to white so it's legible
  const logoFilter = isDark ? "brightness(0) invert(1)" : "none";

  return (
    <div style={{
      position: "absolute",
      top: 48, left: 48,
      zIndex: 100,
      scale: String(entranceScale),
      opacity,
      transformOrigin: "top left",
    }}>
      <Img
        src={staticFile("survex_logo.png")}
        style={{ height: 36, width: "auto", display: "block", filter: logoFilter }}
      />
    </div>
  );
};
