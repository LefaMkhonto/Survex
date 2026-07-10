import "./index.css";
import { Composition } from "remotion";
import { SurvexLaunch } from "./SurvexLaunch";

// 1935 frames = 64.5 seconds @ 30fps
// S1(295)+S2(285)+S3(280)+S4(340)+S5(250)+S6(280)+S7(195)+S8(160) = 2085 - 150 transition overlap = 1935
const TOTAL_FRAMES = 1935;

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
