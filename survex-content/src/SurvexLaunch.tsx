import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2Listings } from "./scenes/Scene2Listings";
import { Scene3QuotesOrders } from "./scenes/Scene3QuotesOrders";
import { Scene4Escrow } from "./scenes/Scene4Escrow";
import { Scene5Chat } from "./scenes/Scene5Chat";
import { Scene6Analytics } from "./scenes/Scene6Analytics";
import { Scene7Free } from "./scenes/Scene7Free";
import { Scene8CTA } from "./scenes/Scene8CTA";

// v4 raw scene durations (net global boundaries + transition overlaps):
// S1=175, S2=200, S3=185, S4=215, S5=170, S6=200, S7=160, S8=105
// 7 transitions: fade(25)+slide(20)*5+fade(25) = 150 overlap
// Net total = 1260 frames (42s)
//
// Global scene boundaries:
// S1: 0–150    S2: 150–330   S3: 330–495   S4: 495–690
// S5: 690–840  S6: 840–1020  S7: 1020–1155 S8: 1155–1260

// Total net frames = 1260. BG music fades in over first 30f and out over last 45f.
const BgMusic: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const volume = interpolate(
    frame,
    [0, 30, durationInFrames - 45, durationInFrames],
    [0, 0.12, 0.12, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  return <Audio src={staticFile("audio/bg-music.mp3")} volume={volume} />;
};

export const SurvexLaunch: React.FC = () => {
  return (
    <AbsoluteFill>
      <BgMusic />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={175}>
          <Scene1Hook />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 25 })} />

        <TransitionSeries.Sequence durationInFrames={200}>
          <Scene2Listings />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 20 })} />

        <TransitionSeries.Sequence durationInFrames={185}>
          <Scene3QuotesOrders />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 20 })} />

        <TransitionSeries.Sequence durationInFrames={215}>
          <Scene4Escrow />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 20 })} />

        <TransitionSeries.Sequence durationInFrames={170}>
          <Scene5Chat />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 20 })} />

        <TransitionSeries.Sequence durationInFrames={200}>
          <Scene6Analytics />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 20 })} />

        <TransitionSeries.Sequence durationInFrames={160}>
          <Scene7Free />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 25 })} />

        <TransitionSeries.Sequence durationInFrames={105}>
          <Scene8CTA />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
