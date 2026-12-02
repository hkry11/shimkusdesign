# shimkusdesign.com: Status Tracker

Single source of truth for where the site stands and what comes next.
Update this file in the same commit as any change to the site or tooling.

**Legend:** `[x]` done, `[~]` in progress, `[ ]` not started, `[!]` blocked

**Current phase:** 1. Create repo and run first mirror

---

## Phase 0: Tooling (done)

- [x] Researched existing Cargo export tools. None exist for Cargo 3, which builds pages in the browser with JavaScript, so a plain download produces empty pages.
- [x] `tools/capture.mjs`: renders every page in a real browser at desktop and mobile sizes and saves the finished page, including Cargo's components
- [x] `tools/lib/merge.mjs`: combines the desktop and mobile captures (Cargo shows a different header on mobile)
- [x] `tools/localize.mjs`: downloads all images, videos, Cargo CSS and CDN files so nothing depends on Cargo's servers
- [x] `tools/probe.mjs`: measures Cargo's runtime behavior (sizing, mobile switch, marquee speed) and checks that our runtime matches
- [x] `site/assets/portfolio/portfolio.js`: reproduces Cargo's runtime behavior the static copy needs (sizing, mobile switch, container widths, marquee)
- [x] `tools/compare.mjs`: screenshots Cargo vs the copy at 4 screen sizes, with pixel diff, text diff, font and broken-request checks, and an HTML report
- [x] `tools/check.mjs`: offline audit (broken links, missing files, stray scripts, unlocalized Cargo URLs, file size limits, CNAME)
- [x] `tools/serve.mjs`: local preview server that behaves like GitHub Pages
- [x] `tools/apply-features.mjs` + `features` in `mirror.config.json`: future features live in separate files and survive re-mirroring
- [x] GitHub Actions: `Mirror from Cargo` (opens a PR), `Deploy site`, `Verify live site` (after each deploy and weekly)

## Phase 1: Repo and first mirror

- [x] Create GitHub repo `shimkusdesign` and push (see `docs/SETUP.md`, step 1)
- [x] Enable Pages with source "GitHub Actions"; allow Actions to create pull requests (SETUP step 2)
- [!] First capture (run locally): 8 routes captured, but `freight.cargo.site` answers the headless capture browser with 403, so images and videos were saved as Cargo's 1x1 placeholder. Needs a decision on how to capture media (see change log)
- [ ] Run **Mirror from Cargo** workflow
- [x] Review probe results: portfolio runtime matches Cargo at all probed sizes (base size and mobile class at 1440x900, 1024x768, 768x1024, 390x844, 844x390; marquee 6.0 px/s per speed unit, not scaled by base size)
- [ ] Review compare report; merge the mirror PR when it is right

## Phase 2: Parity (1:1 verification)

Every item must match Cargo exactly before the domain switch. Verified with `npm run compare` plus a manual check in a browser.

### Pages (desktop 1440 / laptop 1024 / tablet 768 / mobile 390)

| Page | Visual | Text | Links | Notes |
|---|---|---|---|---|
| `/` Home | [ ] | [ ] | [ ] | |
| `/about/` | [ ] | [ ] | [ ] | Contains marquee |
| `/playground/` | [ ] | [ ] | [ ] | |
| `/ugg-details/` | [ ] | [ ] | [ ] | |
| `/apple-festival-details/` | [ ] | [ ] | [ ] | |
| `/moment-details/` | [ ] | [ ] | [ ] | |
| `/your-first-bottle-of-wine-details/` | [ ] | [ ] | [ ] | |
| `/download-now-details/` | [ ] | [ ] | [ ] | |
| `404.html` | [ ] | [ ] | [ ] | Cargo's not-found page |

The page list is auto-discovered by following links; add any page Cargo has that isn't linked to `extraRoutes` in `mirror.config.json`.

### Behaviors

| ID | Behavior | Source | Status | Notes |
|---|---|---|---|---|
| B-1 | Mobile/desktop switch (aspect ratio based, not width) | Cargo runtime | [~] | Formula ported, verified locally; confirm with probe |
| B-2 | `--base-size` type scaling on resize | Cargo runtime | [~] | Matched Cargo at 375x812 and 689x1048 by hand |
| B-3 | Separate mobile header | Cargo page pins | [~] | Handled by merge + `data-cargo-screen` |
| B-4 | Component widths follow container on resize | Cargo runtime | [~] | `--resize-parent-width` kept live |
| B-5 | About page marquee (speed 10, ~60 px/s) | Cargo runtime | [~] | Measured 60.2 px/s on Cargo; probe checks scaling |
| B-6 | Autoplaying muted looping videos on Home | Cargo media | [ ] | Cargo pauses off-screen videos; copy plays all (looks identical) |
| B-7 | Click-to-zoom on `zoomable` images | Cargo runtime | [ ] | **Not yet reproduced.** Check behavior on Cargo, then port |
| B-8 | Image hover scale (`.image-hover`) | Site CSS | [ ] | Pure CSS, expected to work |
| B-9 | `.reveal-heading` animation | Site CSS | [ ] | Confirm whether it animates on Cargo |
| B-10 | Page-to-page navigation | Cargo router | [ ] | Copy uses normal page loads. Visible difference: no in-place transition |
| B-11 | Favicon, page titles, social preview (og/twitter tags) | Cargo head | [ ] | |
| B-12 | Fonts (Marist, Diatype, Favorit) | type.cargo.site | [!] | See decision D-1 |
| B-13 | `f-f` body class (Cargo adds it when the visitor is not on macOS or iOS) | Cargo runtime | [ ] | Capture bakes it in; must be applied per visitor |
| B-14 | Live layout for `column-set`, `gallery-columnized`, `marquee-set` and `bodycopy` (`--fit-height`, `--resize-parent-width`) | Cargo runtime | [ ] | Captures freeze pixel values from 1440 and 390; formulas extracted from Cargo's bundle, `--fit-height` verified on Cargo |

### Intentionally preserved (inactive on Cargo, kept inactive here)

- AOS library is loaded but `AOS.init()` never runs (it sits inside a `<script src>` tag), and no element uses `data-aos`.
- Locomotive Scroll setup in the footer page never runs (the library JS isn't loaded and `DOMContentLoaded` has already fired when Cargo inserts it).
- Commented-out light/dark button in Custom HTML, and a commented-out light-mode rule in Custom CSS.

These are kept in the markup but inactive, so the copy behaves exactly like Cargo. They come back into play under F-1 and F-2.

## Phase 3: Hosting and domain

- [ ] Site live at `https://<username>.github.io/shimkusdesign/` preview (assets use root paths, so the preview only looks right on the custom domain or a user site; use `npm run serve` locally instead)
- [ ] Add custom domain `shimkusdesign.com` in repo Settings > Pages
- [ ] DNS records at registrar (see `docs/DNS.md`)
- [ ] Verify domain in GitHub account settings (prevents takeover)
- [ ] HTTPS certificate issued; "Enforce HTTPS" turned on
- [ ] `Verify live site` workflow passes: shimkusdesign.com matches Cargo
- [ ] **Confirmed by Madison:** site working and hosted on the domain

## Phase 4: Cutover

- [ ] Final mirror run right before cutover (captures any last Cargo edits)
- [ ] Decide what happens to the Cargo site (keep as backup or let lapse)
- [ ] From here on `site/` is the source of truth; stop running the mirror workflow

---

## Feature queue (starts after Phase 3 is confirmed)

Each feature is built in its own files under `site/assets/portfolio/features/`, registered in `mirror.config.json` > `features`, applied with `npm run features`, and checked with `npm run compare` against the previous version so nothing else changes.

| ID | Feature | Status | Notes |
|---|---|---|---|
| F-1 | Dark / light mode toggle | Queued | Cargo had a commented-out toggle button and light-mode CSS stub; design to be agreed with Madison before building. Respect `prefers-color-scheme`, remember choice |
| F-2 | Scrolling animations and smooth scrolling | Queued | Earlier attempts on Cargo (AOS, Locomotive Scroll) never ran. Choose approach, respect `prefers-reduced-motion` |

Add new ideas here with the next ID.

## Decisions

| ID | Decision | Status |
|---|---|---|
| D-1 | **Fonts.** The site uses Cargo-licensed builds of Marist, Diatype and Favorit served from `type.cargo.site`. Default (`fonts.mode: "remote"`) keeps loading them from Cargo, which keeps the look identical but depends on Cargo and on Cargo's license terms covering use off Cargo. Options: keep remote, buy licenses and self-host, or pick replacements (changes the look) | Open, Madison to decide |
| D-2 | Copy uses normal page loads instead of Cargo's in-place page switching | Accepted (static hosting) |

## Change log

| Date | Change |
|---|---|
| 2026-12-01 | Tooling built and tested: capture, merge, localize, probe, compare, check, serve, portfolio runtime, workflows |
| 2026-12-02 | Repo settings applied. Probe passes at all sizes. First capture of all 8 routes committed as work in progress: media missing because freight.cargo.site returns 403 to the headless capture browser. Found frozen layout values (B-13, B-14) to port into `portfolio.js` |
