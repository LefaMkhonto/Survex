import { interpolate, useCurrentFrame } from "remotion";

interface Props {
  durationInFrames: number;
  children: React.ReactNode;
}

export const CameraPush: React.FC<Props> = ({ durationInFrames, children }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [1, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tx = interpolate(frame, [0, durationInFrames], [0, -8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        scale: String(scale),
        translate: `${tx}px 0`,
        transformOrigin: "center center",
      }}
    >
      {children}
    </div>
  );
};
