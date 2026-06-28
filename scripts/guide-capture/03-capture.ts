// scripts/guide-capture/03-capture.ts
// Run with: npx tsx scripts/guide-capture/03-capture.ts
// Prerequisite: npm run dev must be running on port 3000.
import "dotenv/config";
import { chromium, type BrowserContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { DEMO } from "./constants.js";

const BASE_URL = "http://localhost:3000";
const OUT_DIR = path.resolve("public/guide-shots");
const MANIFEST_PATH = path.resolve("app/guides/guide-shots.manifest.json");
const CHUNK_SIZE = 3600; // @supabase/ssr v0.8.0 cookie chunk size

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile:  { width: 390,  height: 844 },
};

// Parse <project-ref> from NEXT_PUBLIC_SUPABASE_URL
function getProjectRef(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  if (!match) throw new Error("Cannot parse project ref from NEXT_PUBLIC_SUPABASE_URL");
  return match[1];
}

// Build @supabase/ssr v0.8.0 chunked cookies for a session.
function buildSessionCookies(
  projectRef: string,
  session: { access_token: string; refresh_token: string; expires_at?: number; token_type?: string; user: object },
): Array<{ name: string; value: string; domain: string; path: string }> {
  const baseName = `sb-${projectRef}-auth-token`;
  const raw = JSON.stringify(session);
  const domain = "localhost";

  if (raw.length <= CHUNK_SIZE) {
    return [{ name: baseName, value: raw, domain, path: "/" }];
  }

  const chunks: Array<{ name: string; value: string; domain: string; path: string }> = [];
  let i = 0;
  while (i * CHUNK_SIZE < raw.length) {
    chunks.push({
      name: `${baseName}.${i}`,
      value: raw.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      domain,
      path: "/",
    });
    i++;
  }
  return chunks;
}

async function signIn(email: string, password: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`signIn(${email}): ${error?.message}`);
  return data.session;
}

async function createAuthContext(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  session: Awaited<ReturnType<typeof signIn>>,
  projectRef: string,
): Promise<BrowserContext> {
  const cookies = buildSessionCookies(projectRef, {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    token_type: session.token_type ?? "bearer",
    user: session.user,
  });

  const context = await browser.newContext();
  await context.addCookies(
    cookies.map((c) => ({
      ...c,
      httpOnly: false,
      secure: false,
      sameSite: "Lax" as const,
    })),
  );

  // Mock TradeSafe GraphQL — finances pages call this server-side,
  // but intercept at network level as a safety net.
  const tradeSafeHost = process.env.TRADESAFE_API_URL ?? "https://api.tradesafe.co.za";
  await context.route(`${tradeSafeHost}/**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { token: null } }),
    });
  });

  return context;
}

async function verifyLogin(context: BrowserContext, dashboardPath: string): Promise<void> {
  const page = await context.newPage();
  await page.goto(`${BASE_URL}${dashboardPath}`, { waitUntil: "networkidle" });
  const url = page.url();
  if (url.includes("/login") || url.includes("/complete-profile")) {
    throw new Error(`Login verification failed — landed on ${url} instead of ${dashboardPath}`);
  }
  console.log("✓ session verified for", dashboardPath);
  await page.close();
}

type ShotEntry = {
  route: string;
  state: string;
  as: "seller" | "buyer" | "public";
  viewport: "desktop" | "mobile";
  caption: string;
};

async function captureShot(
  contexts: Record<string, BrowserContext>,
  publicContext: BrowserContext,
  id: string,
  entry: ShotEntry,
): Promise<void> {
  if (entry.route === "TODO_MANUAL") {
    console.log(`  SKIP (manual) ${id}`);
    return;
  }

  const ctx =
    entry.as === "seller"
      ? contexts.seller
      : entry.as === "buyer"
      ? contexts.buyer
      : publicContext;

  const vp = VIEWPORTS[entry.viewport] ?? VIEWPORTS.desktop;
  const page = await ctx.newPage();
  await page.setViewportSize(vp);

  const outPath = path.join(OUT_DIR, `${id}-${entry.viewport}.png`);
  if (fs.existsSync(outPath)) {
    console.log(`  SKIP (exists) ${id}-${entry.viewport}.png`);
    await page.close();
    return;
  }

  try {
    await page.goto(`${BASE_URL}${entry.route}`, { waitUntil: "networkidle", timeout: 20_000 });
    // Give JS-heavy pages a moment to settle
    await page.waitForTimeout(1000);

    await page.screenshot({ path: outPath, fullPage: true });
    console.log(`  ✓ ${id}-${entry.viewport}.png`);
  } catch (err) {
    console.error(`  ✗ ${id}: ${err}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (/prod/i.test(supabaseUrl)) {
    console.error("❌ NEXT_PUBLIC_SUPABASE_URL looks like production. Aborting.");
    process.exit(1);
  }

  const projectRef = getProjectRef();
  console.log("Project ref:", projectRef);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifest: Record<string, ShotEntry> = JSON.parse(
    fs.readFileSync(MANIFEST_PATH, "utf8"),
  );

  // Sign in both demo users
  console.log("Signing in seller…");
  const sellerSession = await signIn("mkhontolefa90@gmail.com", DEMO.PASSWORD);
  console.log("Signing in buyer…");
  const buyerSession  = await signIn("2429621@students.wits.ac.za", DEMO.PASSWORD);

  const browser = await chromium.launch({ headless: true });

  const sellerCtx = await createAuthContext(browser, sellerSession, projectRef);
  const buyerCtx  = await createAuthContext(browser, buyerSession,  projectRef);
  const publicCtx = await browser.newContext();

  // Verify sessions before starting capture
  await verifyLogin(sellerCtx, "/dashboard");
  await verifyLogin(buyerCtx,  "/customer-dashboard");

  // Capture — seller shots first, then buyer, then public
  const sellerShots = Object.entries(manifest).filter(([, e]) => e.as === "seller");
  const buyerShots  = Object.entries(manifest).filter(([, e]) => e.as === "buyer");
  const publicShots = Object.entries(manifest).filter(([, e]) => e.as === "public");

  console.log(`\nCapturing ${sellerShots.length} seller shots…`);
  for (const [id, entry] of sellerShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  console.log(`\nCapturing ${buyerShots.length} buyer shots…`);
  for (const [id, entry] of buyerShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  console.log(`\nCapturing ${publicShots.length} public shots…`);
  for (const [id, entry] of publicShots) {
    await captureShot({ seller: sellerCtx, buyer: buyerCtx }, publicCtx, id, entry);
  }

  await browser.close();
  console.log("\n✓ capture complete — PNGs in public/guide-shots/");

  // List manual shots
  const manualShots = Object.entries(manifest)
    .filter(([, e]) => e.route === "TODO_MANUAL")
    .map(([id]) => id);
  if (manualShots.length > 0) {
    console.log("\nTODO_MANUAL shots (capture by hand):");
    manualShots.forEach((id) => console.log("  -", id));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
