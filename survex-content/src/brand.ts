// Real primary blue from app/globals.css: --primary: oklch(0.546 0.245 262.881) = #2563EB
// Ring/secondary: oklch(0.623 0.214 259.815) = #3B82F6
// Success green: oklch(0.627 0.194 149.214) = #16A34A

export const BRAND = {
  // BLUE — primary brand (values confirmed from globals.css)
  blue: "#2563EB",
  blueDeep: "#1D4ED8",
  blueLight: "#E8F0FE",
  blueGlow: "rgba(37,99,235,0.30)",

  // NAVY — dark surfaces
  navy: "#0D1B2A",
  navyMid: "#16263A",

  // GREEN — money/success accent ONLY (confirmed from globals.css --success)
  green: "#1A7A4A",
  greenLight: "#E8F5EE",

  // SUPPORT
  amber: "#F59E0B",
  amberBg: "#FEF3C7",
  white: "#FFFFFF",
  offWhite: "#F5F7FB",
  gray: "#6B7280",
  textDark: "#111827",
} as const;

export const SPRING_DEFAULT = { stiffness: 120, damping: 12, mass: 0.8 } as const;
export const SPRING_CARD = { stiffness: 100, damping: 14 } as const;
export const SPRING_STAMP = { stiffness: 180, damping: 8 } as const;
export const SPRING_IMPACT = { stiffness: 150, damping: 9 } as const;
