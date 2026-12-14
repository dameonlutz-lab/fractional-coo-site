# Fractional COO Site

One-page marketing site for Dr. Dameon Lutz's fractional COO practice, serving charter schools and nonprofits ($2M – $30M). Single goal: move visitors toward booking a 30-minute discovery call.

- **Live:** https://fractional-coo-site.pages.dev
- **Repo:** https://github.com/dameonlutz-lab/fractional-coo-site

The `.pages.dev` URL is a temporary placeholder. When you buy a real domain, it becomes the canonical URL and this one recedes into the background (it keeps working as a fallback). See "Adding a custom domain" below.

## Stack

- Next.js 16 App Router + TypeScript, configured for static export (`output: 'export'`)
- React 19
- Tailwind CSS v4 + shadcn/ui (Button, Card, Accordion) + Lucide icons
- Fraunces (display) + Inter (body), self-hosted via `next/font/google`
- Cloudflare Pages for hosting, auto-deploys on push to `main`

The marketing page has no backend. The private **Trade Center** at `/trade` adds a small API served by Cloudflare Pages Functions (`/functions`). See "Trade Center" below.

## Running locally

First time only:

```bash
npm install
```

Then any session:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Saves auto-reload.

Preview a real production build:

```bash
npm run build
npx serve out
```

## Editing copy

Copy lives as plain JavaScript constants at the top of each section component. No CMS. Edit the file, commit, push — Cloudflare deploys in ~2 minutes.

| Section | File | What's in it |
|---|---|---|
| Hero | `src/components/sections/hero.tsx` | Eyebrow, headline, subhead, CTA label, trust-signal line |
| Problem | `src/components/sections/problem.tsx` | Eyebrow, headline, subhead, 3 pain-point objects |
| What I Do | `src/components/sections/what-i-do.tsx` | Eyebrow, headline, subhead, 4 offer objects (name, duration, price anchor, outcome), closer line |
| How It Works | `src/components/sections/how-it-works.tsx` | Eyebrow, headline, subhead, 3 step objects |
| About | `src/components/sections/about.tsx` | Eyebrow, headline, bio paragraphs, pull quote, book line, credentials, veteran line |
| Proof | `src/components/sections/proof.tsx` | `SHOW_PROOF` toggle, eyebrow, headline, 2 testimonial objects |
| FAQ | `src/components/sections/faq.tsx` | Eyebrow, headline, 5 Q&A objects + commented-out 6th slot |
| Final CTA | `src/components/sections/final-cta.tsx` | Headline, subhead, primary CTA label, secondary email prefix |
| Footer | `src/components/sections/footer.tsx` | Copyright line + LinkedIn/email |

All copy is written in second person ("You're running..."). Keep it that way.

## Booking mode — Gmail compose (the current default)

The Hero and Final CTA primary buttons open **Gmail's web compose window** in a new tab, pre-filled with `dameon.lutz@gmail.com` and subject "Discovery call — Fractional COO". This works reliably regardless of the visitor's OS or default mail handler — no mailto configuration required.

The visible email-address fallback links (under the Hero button, under the Final CTA button, and in the footer) use standard `mailto:` so visitors who prefer their native mail app (Outlook, Apple Mail) still get it when clicking the text link directly.

**Editing the email address** — change `email` in [`src/lib/site-config.ts`](src/lib/site-config.ts). One edit updates every link on the site — both the Gmail compose URL and the mailto links.

**Editing the pre-filled subject** — change `emailSubject` in the same file.

## Switching to Calendly later

When you're ready for real scheduling:

1. Create your Calendly event (30-minute discovery call)
2. Copy the event URL (e.g., `https://calendly.com/dameonlutz/discovery-call`)
3. In `src/lib/site-config.ts`, replace `"[CALENDLY_URL]"` with the real URL
4. In `src/components/sections/hero.tsx`, change the Button `render` prop from `href={gmailComposeHref}` to `href={siteConfig.calendlyUrl}`
5. Same swap in `src/components/sections/final-cta.tsx`
6. Commit and push. The email-address fallback lines can stay — they're a good courtesy option for prospects who prefer email.

## Toggles and placeholders

### `SHOW_PROOF` (testimonials, hidden by default)

`src/components/sections/proof.tsx:5` contains `const SHOW_PROOF = false`. While false, the Proof section renders nothing — the site skips straight from About to FAQ.

**When to flip to `true`:**

1. Collect at least one real testimonial (Executive Director, board chair, founding team member — preferably outcome-specific, not generic praise)
2. In `proof.tsx`, replace one of the `[PLACEHOLDER - EDIT ME]` cards with the real quote + attribution
3. Set `SHOW_PROOF = true`
4. Commit and push

### Commented-out 6th FAQ slot

`src/components/sections/faq.tsx` has a commented-out 6th accordion item at the bottom of the `items` array. To activate: uncomment the block, replace the `[PLACEHOLDER - EDIT ME]` values, save. The accordion picks it up automatically — no re-render logic needed.

## Deploying updates

Cloudflare Pages is wired to GitHub auto-deploy. Any change to `main` ships.

```bash
git add .
git commit -m "your message"
git push
```

Build logs: https://dash.cloudflare.com → Workers & Pages → `dameonlutz` → Deployments.

## Adding a custom domain (e.g., `dameonlutz.com`)

When you're ready to spend ~$10/year on a real domain:

1. Buy a domain. Cloudflare Registrar is cheapest and zero-friction, but Namecheap / Google Domains / others work too.
2. Cloudflare dashboard → Workers & Pages → `dameonlutz` project → **Custom domains** tab → **Set up a custom domain**
3. Enter the domain. Cloudflare tells you what DNS records to add.
4. If you bought the domain through Cloudflare Registrar, records add automatically. Otherwise log in to your registrar and add them by hand.
5. SSL provisions in 5 – 15 minutes. You'll get an email when it's live.

The `.pages.dev` URL keeps working forever as a fallback — safe for testing without touching the real domain.

## First 30 days after launch — checklist

The site shipping is the start, not the end. Watch these signals for the first month and let them drive edits.

### Week 1 — verify it works

- [ ] Open the site on your phone and laptop. Every section renders right, no overflow, no awkward wrapping.
- [ ] Click every CTA. Calendly opens and accepts a booking. The Final CTA email link opens a draft with "Discovery call — Fractional COO" pre-filled.
- [ ] Click the footer email link. Opens a plain draft with no pre-filled subject (intentional — different context).
- [ ] Send the URL to 2 – 3 trusted people (a current ED, a board chair, a former colleague). Ask: "what does this site say it's for?" — not "do you like it."

### Weeks 2 – 4 — observe what the site does

Track these yourself in a note, not a dashboard:

- [ ] **Calendly bookings/week.** Target for month 1: 1 – 3 calls.
- [ ] **Booking → kept-call rate.** If people aren't showing up, check Calendly reminder settings.
- [ ] **Call → Audit conversion.** Of calls taken, how many lead to a signed Audit? Rough benchmark: 30%+.
- [ ] **Which FAQ question keeps surfacing on calls.** When one question comes up 3+ times, it becomes the 6th FAQ slot (see toggle above).
- [ ] **Words prospects use.** If EDs describe their pain in language that's different from the Problem section, rewrite the Problem to match their words — not yours.

### Triggers to revisit the site

- [ ] **First real testimonial** → update Proof card + flip `SHOW_PROOF = true`
- [ ] **Sixth FAQ pattern emerges** → uncomment and fill in the slot in `faq.tsx`
- [ ] **Custom domain purchased** → run the custom-domain steps above
- [ ] **You want analytics** → add Plausible (privacy-first, cookie-free, single script tag). Defer until there's traffic worth measuring.

## Trade Center (`/trade`)

A private charting and order-routing page. It's not linked from the homepage and is marked `noindex`.

**What's on it**
- **TradingView chart + ticker tape.** TradingView's free embeds, using their data. Works with zero setup.
- **"Your data feed" chart.** TradingView's open-source Lightweight Charts, drawn from *your* backend (`/api/candles`), with volume and SMA 20/50 overlays.
- **Quote panel, order ticket, account and positions, cancel orders.**
- **Integrations panel.** Shows which platforms are plugged in and the exact TradingView webhook URL and alert message.

**How it's built**

```
src/app/trade/page.tsx               page (static)
src/components/trade/*               UI: TradingView embeds, native chart, ticker, panels
src/lib/trading/                     shared types, demo feed, browser API client
src/server/trading/                  backend (runs on Cloudflare, never shipped to browsers)
  plugin.ts                          DataProvider and Broker interfaces: the plug-in contract
  registry.ts                        list of plugged-in platforms (add new ones here)
  providers/  demo, coinbase, alpaca, polygon, finnhub, custom
  brokers/    simulated, alpaca
  handlers.ts                        API logic, order validation, TradingView webhook
functions/api/*                      Cloudflare Pages Functions routes (thin wrappers)
```

| Endpoint | Auth | What it does |
|---|---|---|
| `GET /api/providers` | public | Lists feeds and brokers and whether each is configured |
| `GET /api/quote?symbol=&provider=` | public | Normalized quote |
| `GET /api/candles?symbol=&interval=&provider=&limit=` | public | Normalized OHLCV bars |
| `GET /api/account?broker=` | admin token | Account, positions, recent orders |
| `POST /api/orders` / `DELETE /api/orders?id=` | admin token | Place or cancel orders |
| `POST /api/webhooks/tradingview` | passphrase in body | TradingView alerts → forward and/or route an order |

**Turning things on.** Set variables in Cloudflare → Workers & Pages → project → Settings → Variables and Secrets. Mark keys as *Secret*. Redeploy after changes. The full list with comments is in [`.dev.vars.example`](.dev.vars.example) and [`src/server/trading/env.ts`](src/server/trading/env.ts).

1. `ADMIN_TOKEN`: a long random string. Unlocks the account and order panels (paste it on the page; it's kept in that browser tab only).
2. Pick data: Coinbase (crypto) works with no key. For stocks, add `ALPACA_KEY_ID` + `ALPACA_SECRET_KEY` (free at alpaca.markets) or `POLYGON_API_KEY`. Set `DEFAULT_DATA_PROVIDER`.
3. Brokerage: the same Alpaca keys enable the Alpaca broker in **paper** mode. Set `DEFAULT_BROKER=alpaca`. Live money needs `ALPACA_LIVE=true` as well. Leave it off until you've tested.
4. `TRADING_ENABLED=true` is the master switch. Without it, every order and webhook trade is refused. Extra guardrails: `MAX_ORDER_QTY` (default 100), `ALLOWED_SYMBOLS`.
5. TradingView alerts: set `TRADINGVIEW_WEBHOOK_SECRET`, then in TradingView: Create Alert → Notifications → Webhook URL `https://<your-site>/api/webhooks/tradingview`, message as shown in the Integrations panel. Webhooks need a paid TradingView plan. Optional `ALERT_FORWARD_URL` copies every alert to Zapier, Make, n8n, Slack or Discord.

**Plugging in another platform.** Write one file in `src/server/trading/providers/` (data) or `src/server/trading/brokers/` (execution) implementing the interface in `plugin.ts`, add it to `registry.ts`, deploy. The API, UI and webhook pick it up automatically. Or skip the code: point `CUSTOM_CANDLES_URL` / `CUSTOM_QUOTE_URL` at any endpoint that returns the JSON shape described in `providers/custom.ts`.

**Running it locally.** `npm run dev` shows the page with an in-browser demo feed (no API). For the full stack, copy `.dev.vars.example` to `.dev.vars`, fill it in, and run `npm run preview:full` (builds, then serves pages + functions on http://localhost:8788).

## Scope discipline — what this site will NOT do

Single page, single goal. Do not add these without a real reason:

- Pricing page (it's a call topic, intentionally)
- Blog, newsletter signup, lead magnets, downloadable PDFs
- Multi-page navigation
- Client logos (unless you explicitly provide real ones)
- Tracking pixels, analytics, cookies on the initial build — Plausible only if you add it deliberately later
- Vercel as host
- Stock photos, hero video, parallax, animations beyond subtle fade-in

## Day-job firewall — what never appears on this site

This is your private practice. These stay off the site at all times:

- Current employer (NAVSUP, FLC Yokosuka, DMSS, or any federal/contractor role)
- Government/DoD affiliation references, .mil addresses, DoD logos
- Active clearance mentions
- Current duty station or contract details

Past military service (U.S. Marine Corps) is fine in **past tense only**, with no rank, unit, or current-duty language. Civilian credentials (DBA, Ed.D., MS, charter/nonprofit roles) are always fine.
