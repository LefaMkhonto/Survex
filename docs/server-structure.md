
survex
Build a mobile and web application aimed at providing AI tools and analytics to improve small to medium sized businesses

can you please design a confirmation email html for supabase please considering the color pallete in the document so that i can copy and paste it please


Supabase confirmation email HTML design
Last message 1 hour ago
Budget-friendly beta hosting on DigitalOcean
Last message 2 hours ago
Social media management tools for product launch
Last message yesterday
Creating platform guide pages with automated screenshots
Last message yesterday
Automating feature testing with Playwright and worker timing
Last message 2 days ago
Creating a terms of use prompt
Last message 4 days ago
Interactive platform testing checklist
Last message 4 days ago
Structuring multiple business ventures under one company
Last message 4 days ago
Untitled
Last message 6 days ago
💬 Hey Claude
Last message 6 days ago
Email notification system for platform transactions
Last message 7 days ago
Founder salary and personal expenses from startup funding
Last message Jun 22
Unified UI prompt for marketplace platform
Last message Jun 21
OAuth login integration for Apple and Google
Last message Jun 21
Connecting analytics UI to database backend
Last message Jun 19
Managing AI code generator credits for platform development
Last message May 13
GitHub Copilot prompt for project update
Last message Apr 2
Summarizing project context from ChatGPT conversations
Last message Mar 24
Memory
Only you
Purpose & context Lefa is building Survex (trading under Mkhonto Tech & Engineering (Pty) Ltd), a South African SME marketplace platform at survex.co.za. The concept is similar to Bark.com/Airbnb: small businesses list services and products, transact securely via TradeSafe escrow, and access AI-powered growth tools — all in one no-code platform. Core differentiators: The bundle of marketplace discovery + escrow trust + quote-to-escrow flows + AI business intelligence, none of which any existing SA marketplace combines. This is explicitly not just "no-code payment acceptance" (which already exists via Netcash, Ozow, others). Revenue model: Commission-based (2.5% on GMV, introductory rate). No subscription model at launch. Service categories: Home Services, Personal & Lifestyle, Professional Services, Education & Training, Food & Catering, Automotive. Product categories: Beauty/Skincare, Fashion, Home Decor, Health & Wellness, Food Products, Tech & Digital. No second-hand items at launch. AI features (tiered unlock by transaction volume): Revenue/margin analysis, customer intelligence, cash flow health, SA funding matching (SEFA, NYDA, IDC), risk scoring, competitive intelligence, marketing copy generation, predictive analytics. Premium Seller badge is merit-based (earned, not paid). Launch strategy: Closed beta (~20 sellers from existing network) → second seller cohort → public buyer-facing launch. Tech stack: Next.js (App Router) + TypeScript + Drizzle ORM + Supabase (auth, Postgres, storage) + TradeSafe API (escrow, already built) + Resend (email) + Tailwind v4 + shadcn/ui + lucide-react. Constraints: ~14 hrs/week dev capacity, student founder, prior marketplace build experience. Company registered; banking via Nedbank Startup Bundle. Key stakeholders/relationships: TradeSafe (escrow provider — Standard Bank has ~35% ownership stake, commercial terms need written clarification before raising capital). AI startup stake (informal, shareholders agreement urgently needed, shares should be issued to holding company not personally). --- Current state Deployment: Survex is being deployed to a DigitalOcean $6/month droplet (survex-server, IP 143.244.158.220). Key deployment issues resolved: swap space required for Next.js/Turbopack build on 1GB RAM; tmux needed for persistent SSH sessions; GitHub authentication via SSH key (not password). App at /var/www/survex, managed via pm2 + Nginx reverse proxy + Let's Encrypt SSL. GitHub: github.com/LefaMkhonto/Survex. Beta prep: Building toward a closed beta launch. In-platform how-to guide pages (6 workflows) are scaffolded with placeholder screenshots; real screenshots pending Playwright capture pipeline execution, after which flipping SHOTSCAPTURED = true replaces all placeholders simultaneously. Mobile responsiveness: A Claude Code prompt was prepared to implement a collapsible drawer for the dashboard side menu (primary mobile issue) and run a full mobile audit at 375px/414px breakpoints. Email notifications: A Claude Code prompt was prepared to implement transactional emails via Resend across all trigger points (chat, orders, quotes, milestones, disputes, welcome). Email failures must never block primary actions. Finances/wallet pages: Claude Code prompt prepared for separate business dashboard and customer dashboard finance pages (TradeSafe account details, update, withdrawal). --- On the horizon Executing the Playwright screenshot capture pipeline for guide pages (dev database only, hard abort guard against production, demo seed approach for state-dependent screens; one TradeSafe-hosted checkout screen requires manual capture). Running the logic audit Claude Code prompt (fee calculator, state machine, worker timing, milestone sequencing, quote validation, job system locking/deduplication, gap analysis) — read-only, no mutations. Confirming TradeSafe payout compatibility with Nedbank before the first live transaction. Getting a shareholders agreement in place for the AI startup stake (target: within 60 days of when this was flagged); ensuring shares issued to holding company. Beta launch metrics to track: GMV per seller, 60-day retention, completed quote-to-escrow flows. Longer-term product roadmap: seller subscription billing → POS/fintech infrastructure. SA payment licensing regulatory shift expected ~late 2026 (activity-based model) — worth monitoring. --- Key learnings & principles TradeSafe structural risk: TradeSafe holds funds, not Survex — this must be explicit in Terms of Use (users enter a separate legal relationship with TradeSafe; Survex disclaims liability for TradeSafe acts/omissions). TradeSafe's ownership structure needs legal review before any investor finalisation. Fee structure (exact): R5 flat fee + 2.5% variable for TradeSafe; 2.5% platform fee for Survex; 15% VAT applied to TradeSafe fees only (not Survex platform fee). South Africa VAT remains 15% (proposed increases reversed). Investor readiness: Don't raise capital yet — nail beta metrics first. Rehearse a Kandua comparison answer before any investor meeting. Differentiation story: quote-to-escrow flow is already built and demo-able, not a roadmap promise. Entity structure: Holding company (Mkhonto Tech & Engineering) trades as Survex now; spin Survex into a subsidiary only when an investor requires a clean cap table. FNB First Business Zero ineligibility: Zero-fee accounts like FNB First Business Zero are sole-proprietor only — ineligible for (Pty) Ltd companies. Auth architecture: Supabase middleware runs in Edge Runtime — Drizzle ORM unusable there. Profile completeness gate must use Supabase REST client. Google OAuth bypasses sign-up form, so a handlenew_user trigger on auth.users populates profiles regardless of provider; actions/sign-up.ts must use update not insert (to avoid race with trigger) and should use .returning() or row-count check to surface silent failures. Build RAM constraints: 1GB droplet insufficient for Next.js/Turbopack build — requires 2GB swap before building. Remotion scope: Renders React components to video only — cannot capture live app screens. Playwright is the correct tool for automated screenshot capture of state-dependent app screens. --- Approach & patterns Claude Code prompting style: Lefa writes structured markdown prompts with audit-first phases, explicit do-not-touch sections, and batched check-ins. All prompts protect escrow/TradeSafe/webhook logic, existing schema, and unrelated pages from modification. Tooling for AI-assisted dev: Claude for prompt generation and architecture decisions; Claude Code for codebase execution; Gemini CLI as a free-tier workhorse for larger implementation tasks. Markdown implementation plan files are used to direct autonomous codebase edits. Decision-making: Uses a multi-perspective "council" format for high-stakes decisions (entity structure, banking, competitive positioning) — surfacing contrarian, first-principles, expansionist, executor perspectives before a chairman's verdict. Communication style: Direct and practical. Pushes back clearly when responses overcomplicate or miss the point. Expects concise diagnosis over generic troubleshooting. Flags when solutions aren't working immediately. Scope discipline: Strong preference for extending existing pages rather than rebuilding. Prompts scoped tightly to avoid unintended side effects on unrelated systems. --- Tools & resources Dev: Next.js, TypeScript, Drizzle ORM, Supabase, TradeSafe API, Resend, Tailwind v4, shadcn/ui, lucide-react, Remotion + ElevenLabs (video content), Playwright (screenshot capture) AI tooling: Claude (architecture, prompts, content), Claude Code (codebase execution), Gemini CLI (free-tier implementation) Content/social: Buffer (scheduling/analytics), CapCut (short-form video trimming), Metricool (future upgrade) Infra: DigitalOcean ($6/month droplet), Nginx, pm2, Let's Encrypt, tmux Business: Nedbank Startup Bundle, TradeSafe escrow, CIPC registration docs (CoR14.3, CoR15.1A, beneficial ownership disclosure) SA funding context: SEFA, NYDA, IDC (relevant both as Survex AI feature and as potential founder resources)

Last updated 12 hours ago

Instructions
Add instructions to tailor Claude’s responses

Files
5% of project capacity used
Search mode

survex-server-structure.md
145 lines

md



survex-test-checklist.jsx
401 lines

jsx



TESTING_CHECKLIST.md
184 lines

md



PROJECT_STRUCTURE.md
626 lines

md



STYLE_GUIDE.md
344 lines

md



database-schema.md
920 lines

md



supabase-clients-and-middleware.md
313 lines

md



transaction-lifecycle.md
487 lines

md



llm-council-skill.md
154 lines

md



Survex schema
970 lines

text



The tradesafe api structure
326 lines

text



claude-context.md
180 lines

md



Survex platform stratergy.txt
1,419 lines

txt



Ai features for SMEs.txt
1,129 lines

txt



below are the links to the chat gpt prompt
4 lines

text


survex-server-structure.md


# Survex Server Structure
**Droplet:** survex-server · IP: 143.244.158.220 · Digital Ocean $6/mo (1GB RAM, 1 vCPU, 25GB SSD)
**OS:** Ubuntu 24.04.3 LTS
 
---
 
## Top-Level Directory Layout
 
```
/
├── var/
│   └── www/
│       └── survex/              # Main application root
├── etc/
│   ├── nginx/                   # Nginx config
│   │   ├── nginx.conf
│   │   └── sites-available/
│   │       └── survex           # Virtual host config
│   │   └── sites-enabled/
│   │       └── survex -> ...    # Symlink to sites-available
│   └── letsencrypt/             # SSL certificates (Certbot)
│       └── live/
│           └── survex.co.za/
│               ├── fullchain.pem
│               └── privkey.pem
├── swapfile                     # 2GB swap (added manually for build)
└── root/
    └── .ssh/
        └── authorized_keys      # Your public SSH key
```
 
---
 
## Application Root: `/var/www/survex`
 
```
survex/
├── .env                         # Environment variables (secrets — never commit)
├── .next/                       # Next.js production build output
├── ecosystem.config.js          # pm2 process config (app + worker)
├── deploy.sh                    # One-command deploy script
│
├── app/                         # Next.js App Router pages & API routes
├── actions/                     # Server actions
├── components/                  # React components
├── lib/                         # Supabase clients, helpers
├── workers/                     # Background worker (escrow reconciliation)
├── validation/                  # Zod schemas
├── drizzle/                     # DB migrations
├── scripts/                     # Dev tooling (guide screenshots, seeds)
├── public/                      # Static assets
├── docs/                        # Architecture documentation
│
├── package.json
├── next.config.ts
├── drizzle.config.ts
├── tsconfig.json
└── node_modules/
```
 
---
 
## Process Management (pm2)
 
Two persistent processes managed by pm2:
 
| Process Name    | Command           | Port | Purpose                                 |
|-----------------|-------------------|------|-----------------------------------------|
| `survex-app`    | `next start`      | 3000 | Next.js app (SSR, API routes, webhooks) |
| `survex-worker` | `npm run worker`  | —    | Background escrow reconciliation worker |
 
pm2 auto-restarts both processes on crash and on server reboot.
 
**pm2 log location:** `/root/.pm2/logs/`
- `survex-app-out.log` — stdout
- `survex-app-error.log` — stderr
- `survex-worker-out.log` — stdout
- `survex-worker-error.log` — stderr
---
 
## Nginx
 
Nginx runs on ports 80 (HTTP) and 443 (HTTPS) and reverse-proxies all traffic to the Next.js app on port 3000.
 
**Config file:** `/etc/nginx/sites-available/survex`
 
```
Internet (443/HTTPS)
       ↓
    Nginx
       ↓
localhost:3000 (Next.js)
```
 
HTTP (port 80) is automatically redirected to HTTPS by Certbot.
 
---
 
## SSL (Let's Encrypt / Certbot)
 
- Certificates stored at `/etc/letsencrypt/live/survex.co.za/`
- Auto-renews every 60–90 days via Certbot systemd timer
- No manual renewal needed
---
 
## Swap
 
A 2GB swapfile was added at `/swapfile` to support the Next.js/Turbopack build on the 1GB droplet.
 
- Persisted across reboots via `/etc/fstab`
- Active during build; low overhead at runtime
---
 
## External Services (not on droplet)
 
| Service     | Purpose                              | Managed by   |
|-------------|--------------------------------------|--------------|
| Supabase    | Auth, Postgres database, file storage | Supabase cloud |
| TradeSafe   | Escrow & payments (GraphQL API)       | TradeSafe    |
| Resend      | Transactional email                   | Resend cloud |
 
---
 
## DNS
 
Domain `survex.co.za` has an A record pointing to `143.244.158.220`.
Both `survex.co.za` and `www.survex.co.za` resolve to the droplet.
 
---
 
## Key Files at a Glance
 
| File | Purpose |
|------|---------|
| `/var/www/survex/.env` | All secrets and environment variables |
| `/var/www/survex/ecosystem.config.js` | pm2 process definitions |
| `/var/www/survex/deploy.sh` | Run after every `git push` to deploy |
| `/etc/nginx/sites-available/survex` | Nginx reverse proxy config |
| `/etc/letsencrypt/live/survex.co.za/` | SSL cert files |
| `/swapfile` | 2GB virtual RAM for builds |
| `/root/.pm2/logs/` | App and worker logs |
 
