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
import { Paperclip, Send } from "lucide-react";
import { BRAND, SPRING_CARD, SPRING_DEFAULT } from "../brand";
import { AmbientBackground } from "../components/AmbientBackground";
import { CameraPush } from "../components/CameraPush";
import { fontFamily } from "../font";

const DURATION = 250;
const EXIT_START = 210;
const EXIT_END = 225;

// Bubble: 20px text, padding 16px 22px, max-width 560px
const Bubble: React.FC<{ text: string; isRight: boolean; start: number }> = ({ text, isRight, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, frame - start), fps, config: SPRING_CARD });
  const borderRadius = isRight ? "18px 18px 4px 18px" : "18px 18px 18px 4px";
  return (
    <div style={{
      display: "flex", justifyContent: isRight ? "flex-end" : "flex-start",
      marginBottom: 14, padding: "0 20px",
    }}>
      <div style={{
        backgroundColor: isRight ? BRAND.blue : "#1F3347",
        borderRadius,
        padding: "16px 22px",
        fontFamily, fontSize: 20, color: BRAND.white, lineHeight: 1.45,
        maxWidth: 560,
        translate: `${interpolate(s, [0, 1], [isRight ? 30 : -30, 0])}px ${interpolate(s, [0, 1], [20, 0])}px`,
        opacity: interpolate(s, [0, 1], [0, 1]),
        scale: String(interpolate(s, [0, 1], [0.8, 1])),
      }}>{text}</div>
    </div>
  );
};

// Typing dots — 3 × 9px, animated before bubble 2 enters
const TypingDots: React.FC<{ visible: boolean }> = ({ visible }) => {
  const frame = useCurrentFrame();
  if (!visible) return null;
  return (
    <div style={{ display: "flex", padding: "0 20px", marginBottom: 14 }}>
      <div style={{
        backgroundColor: "#1F3347", borderRadius: "18px 18px 18px 4px",
        padding: "16px 22px", display: "flex", gap: 7, alignItems: "center",
      }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            width: 9, height: 9, borderRadius: "50%", backgroundColor: BRAND.gray,
            opacity: 0.4 + Math.sin((frame + i * 8) / 8) * 0.6,
            scale: String(0.8 + Math.sin((frame + i * 8) / 8) * 0.2),
          }} />
        ))}
      </div>
    </div>
  );
};

// Chat input bar — placeholder text + blue send button
const ChatInput: React.FC<{ windowOpacity: number }> = ({ windowOpacity }) => {
  const frame = useCurrentFrame();
  // Animate send button: pulses gently
  const sendPulse = 1 + Math.sin(frame / 20) * 0.04;
  // Send icon brightens when the last bubble appears (local ~66)
  const sendGlow = interpolate(frame, [70, 85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{
      borderTop: "1px solid rgba(255,255,255,0.08)",
      padding: "14px 20px",
      display: "flex", alignItems: "center", gap: 12,
      backgroundColor: "rgba(0,0,0,0.20)",
      opacity: windowOpacity,
    }}>
      {/* Attachment icon — Lucide Paperclip */}
      <div style={{
        width: 38, height: 38, borderRadius: "50%",
        backgroundColor: "rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
      }}>
        <Paperclip size={18} strokeWidth={1.5} color="rgba(255,255,255,0.40)" />
      </div>

      {/* Input field */}
      <div style={{
        flex: 1,
        backgroundColor: "rgba(255,255,255,0.06)",
        borderRadius: 24,
        border: "1px solid rgba(255,255,255,0.10)",
        padding: "13px 20px",
        fontFamily, fontSize: 17,
        color: "rgba(255,255,255,0.35)",
      }}>
        Type a message...
      </div>

      {/* Send button — BLUE circle with Lucide Send icon */}
      <div style={{
        width: 46, height: 46, borderRadius: "50%",
        backgroundColor: BRAND.blue,
        boxShadow: `0 0 ${12 + sendGlow * 16}px rgba(37,99,235,${0.3 + sendGlow * 0.4})`,
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
        scale: String(sendPulse),
      }}>
        <Send size={20} strokeWidth={2} color={BRAND.white} />
      </div>
    </div>
  );
};

export const Scene5Chat: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Chat window lifts in: local 10
  const windowS = spring({ frame: Math.max(0, frame - 10), fps, config: SPRING_CARD });
  const windowOpacity = interpolate(windowS, [0, 1], [0, 1]);
  const windowFloat = Math.sin(frame / 22) * 3;
  // BLUE online dot — 10px, sine opacity
  const onlinePulse = 0.5 + Math.sin(frame / 15) * 0.5;

  // Notification bar: local 95
  const notifS = spring({ frame: Math.max(0, frame - 95), fps, config: SPRING_DEFAULT });
  const notifTY = interpolate(notifS, [0, 1], [-44, 0]);

  // Tagline: local 120
  const labelS = spring({ frame: Math.max(0, frame - 120), fps, config: SPRING_DEFAULT });

  const exitOpacity = interpolate(frame, [EXIT_START, EXIT_END], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitY = interpolate(frame, [EXIT_START, EXIT_END], [0, 30], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });


  // Typing dots visible between bubble 1 (30) and bubble 2 (48)
  const showTyping = frame >= 38 && frame < 48;

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" glowOrigin="bottom-left" />
      <CameraPush durationInFrames={DURATION}>
        <AbsoluteFill style={{
          justifyContent: "center", alignItems: "center", flexDirection: "column",
          gap: 28,
          opacity: exitOpacity, translate: `0 ${exitY}px`,
        }}>
          <Sequence from={20}><Audio src={staticFile("audio/scene5.mp3")} /></Sequence>

          {/* Chat window — 860px wide, navyMid bg, 20px border-radius */}
          <div style={{
            backgroundColor: BRAND.navyMid, width: 860, borderRadius: 20,
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 16px 48px rgba(0,0,0,0.40)",
            overflow: "hidden",
            translate: `0 ${interpolate(windowS, [0, 1], [90, windowFloat])}px`,
            opacity: windowOpacity,
            scale: String(interpolate(windowS, [0, 1], [0.92, 1])),
            position: "relative",
          }}>
            {/* Header bar — 60px tall */}
            <div style={{
              backgroundColor: "rgba(0,0,0,0.28)", height: 60,
              display: "flex", alignItems: "center", padding: "0 24px", gap: 12,
              position: "relative", zIndex: 5,
            }}>
              {/* Avatar placeholder */}
              <div style={{
                width: 38, height: 38, borderRadius: "50%",
                backgroundColor: BRAND.blue, display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 16, flexShrink: 0,
              }}>N</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily, fontSize: 18, fontWeight: 600, color: BRAND.white, lineHeight: 1.2 }}>Nandi's Beauty Studio</div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {/* BLUE online dot — 10px */}
                  <div style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: BRAND.blue, opacity: onlinePulse }} />
                  <span style={{ fontFamily, fontSize: 13, color: "rgba(255,255,255,0.55)" }}>Online now</span>
                </div>
              </div>
              <span style={{ fontFamily, fontSize: 13, fontWeight: 600, color: BRAND.blue }}>● Live</span>
            </div>

            {/* BLUE notification bar — 44px, local 95, slides down from top */}
            <div style={{
              position: "absolute", top: 60, left: 0, right: 0, zIndex: 10,
              backgroundColor: BRAND.blue, height: 44,
              display: "flex", alignItems: "center", padding: "0 24px", gap: 8,
              translate: `0 ${notifTY}px`,
              opacity: interpolate(notifS, [0, 1], [0, 1]),
              borderRadius: "0 0 13px 13px",
            }}>
              <span style={{ fontSize: 15 }}>✓</span>
              <span style={{ fontFamily, fontSize: 16, fontWeight: 600, color: BRAND.white }}>Quote sent — R450 · Awaiting confirmation</span>
            </div>

            {/* Bubbles — local 30/48/66 */}
            <div style={{ paddingTop: 20, paddingBottom: 12 }}>
              <Bubble text="Hi, do you do knotless braids?" isRight={false} start={30} />
              <TypingDots visible={showTyping} />
              <Bubble text="Yes! Full head is R450. Want to book?" isRight={true} start={48} />
              <Bubble text="Let's do it 🙌" isRight={false} start={66} />
            </div>

            {/* Chat input area — placeholder + send button */}
            <ChatInput windowOpacity={windowOpacity} />
          </div>

          {/* Tagline — "All conversations. One inbox." 28px 600, local 120 */}
          <div style={{
            fontFamily, fontSize: 28, fontWeight: 600, color: BRAND.white, textAlign: "center",
            opacity: interpolate(labelS, [0, 1], [0, 1]),
            translate: `0 ${interpolate(labelS, [0, 1], [20, 0]) + Math.sin(frame / 20) * 2}px`,
          }}>
            All conversations. One inbox.
          </div>
        </AbsoluteFill>
      </CameraPush>
    </AbsoluteFill>
  );
};
