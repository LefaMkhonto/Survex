import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2Listings } from "./scenes/Scene2Listings";
import { Scene3QuotesOrders } from "./scenes/Scene3QuotesOrders";
import { Scene4Escrow } from "./scenes/Scene4Escrow";
import { Scene5Chat } from "./scenes/Scene5Chat";
import { Scene6Analytics } from "./scenes/Scene6Analytics";
import { Scene7Free } from "./scenes/Scene7Free";
import { Scene8CTA } from "./scenes/Scene8CTA";

// Scene durations (audio-matched: in-transition + audio_frames + 30f padding + out-transition):
// S1=295, S2=285, S3=280, S4=340, S5=250, S6=280, S7=195, S8=160
// 7 transitions: fade(25)+slide(20)*5+fade(25) = 150 overlap
// Net total = 2085 - 150 = 1935 frames (~64.5s)

// Total net frames = 1260. BG music fades in over first 30f and out over last 45f.
const BgMusic: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const volume = interpolate(
    frame,
    [0, 30, durationInFrames - 45, durationInFrames],
    [0, 0.08, 0.08, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return <Audio src={staticFile("audio/bg-music.mp3")} volume={volume} />;
};

export const SurvexLaunch: React.FC = () => {
  return (
    <AbsoluteFill>
      <BgMusic />
      <TransitionSeries
        style={{
          translate: "2px 0px",
        }}
      >
        <TransitionSeries.Sequence durationInFrames={295}>
          <Scene1Hook />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 25 })}
        />

        <TransitionSeries.Sequence durationInFrames={285}>
          <Scene2Listings />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={280}>
          <Scene3QuotesOrders />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={340}>
          <Scene4Escrow />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={250}>
          <Scene5Chat />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={280}>
          <Scene6Analytics />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />

        <TransitionSeries.Sequence durationInFrames={195}>
          <Scene7Free />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 25 })}
        />

        <TransitionSeries.Sequence durationInFrames={160}>
          <Scene8CTA />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
