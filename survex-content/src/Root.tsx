import "./index.css";
import { Composition } from "remotion";
import { SurvexLaunch } from "./SurvexLaunch";

// 1260 frames = 42 seconds @ 30fps
const TOTAL_FRAMES = 1260;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SurvexLaunch"
        component={SurvexLaunch}
        durationInFrames={TOTAL_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
