# shimkusdesign.com: Status Tracker

Single source of truth for where the site stands and what comes next.
Update this file in the same commit as any change to the site or tooling.

**Legend:** `[x]` done, `[~]` in progress, `[ ]` not started, `[!]` blocked

**Current phase:** 3. Hosting and domain (site deployed to GitHub Pages; custom domain next)

---

## Next up (work queue)

Run `/site-status` for a summary or `/next` to start the first open item (user-level commands in the owner's `~/.claude/commands/`, not in this repo). Work top to bottom; each item says
what "done" means. Move an item to the change log when it is done.

| # | Item | Gate | Done when |
|---|---|---|---|
| N-1 | Domain (registered with Cargo, Cargo nameservers): add the GitHub records from `docs/DNS.md` in Cargo's domain DNS settings. Since the Cargo site will be cancelled, first confirm DNS stays active without a site plan, or move DNS off Cargo (nameservers to another DNS host, or transfer the domain) and add the records there. Check: the domain's HTTP response no longer says `Server: Cargo`. Then set the custom domain in Settings > Pages, verify it in account settings, enforce HTTPS | Owner makes the DNS change (2026-12-02: not done yet, owner could not log in to Cargo) | The domain in `mirror.config.json` serves the site over HTTPS |
| N-2 | Run the `Verify live site` workflow and report its result | N-1 | Live compare matches the local results (24/32, rest is D-3) |
| N-3 | Owner confirms the live site works | N-2 | Owner says so in chat; tick Phase 3's last box |
| N-4 | F-3 Nav bar changes | N-3. Ask the owner exactly what to change first | Changes live in their own feature files; compare shows no other differences |
| N-5 | F-2 Scroll animations and smooth scrolling | N-3. Agree on the approach with the owner first | Feature files; respects `prefers-reduced-motion` |
| N-6 | F-1 Light / dark mode | N-3. Agree on the design with the owner first | Feature files; respects `prefers-color-scheme`, remembers the choice |

### Notes for new sessions

- Read `CLAUDE.md` first. Features go in `site/assets/portfolio/features/`, registered in `mirror.config.json` > `features`, applied with `npm run features`. Never hand-edit `site/**/index.html`.
- Cloud sessions need this repo's cloud environment, which allows the Cargo site host (`mirror.config.json` > `source`), `freight.cargo.site`, `build.cargo.site`, `type.cargo.site`, `static.cargo.site`, `cdn.jsdelivr.net` and the site's domain. In that container run localize as `NODE_USE_ENV_PROXY=1 npm run localize` (Node's fetch ignores the proxy otherwise). A local Mac needs neither.
- After a tool change, rebuild without Cargo: `node tools/capture.mjs --from-snapshots && npm run localize` (snapshots are local only, not in git; a fresh clone needs `npm run capture`).
- `npm run compare` takes about 40 minutes for all pages; use `--route /x` while iterating. It shows Cargo with the same Marist fonts (D-1); `--original-fonts` turns that off.
- Commits: plain messages, under the owner's git identity, no attribution lines of any kind.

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
- [x] First capture (run locally): 8 routes. `freight.cargo.site` rejects the headless user agent (403), so the capture browser presents as regular Chrome (`browser.standardUserAgent`, approved). Cargo also unloads off-screen images, so the capture records real sources while scrolling and restores them
- [ ] Run **Mirror from Cargo** workflow (optional: confirms CI can capture too; local capture was used instead)
- [x] Review probe results: portfolio runtime matches Cargo at all probed sizes (base size and mobile class at 1440x900, 1024x768, 768x1024, 390x844, 844x390; marquee 6.0 px/s per speed unit, not scaled by base size)
- [x] Review compare report; merged to `main` (2026-12-02)

## Phase 2: Parity (1:1 verification)

Every item must match Cargo exactly before the domain switch. Verified with `npm run compare` plus a manual check in a browser.

### Pages (desktop 1440 / laptop 1024 / tablet 768 / mobile 390)

Last `npm run compare` (2026-12-02, Cargo shown with the same Marist fonts, D-1): 24/32 under the 0.5% threshold. Element positions, page heights and text are identical on all 32; the 8 over-threshold results are image resampling at 1024 and 768 (D-3).

| Page | Visual | Text | Links | Notes |
|---|---|---|---|---|
| `/` Home | [x] | [x] | [x] | 0.07 / 0.02 / 0.13 / 0.00 % |
| `/about/` | [x] | [x] | [x] | 0.00 % at all sizes. Contains marquee |
| `/playground/` | [~] | [x] | [x] | 0.01 / 0.78 / 1.11 / 0.00 %. Over threshold at 1024 and 768 only from image resampling (D-3, accepted) |
| `/ugg-details/` | [x] | [x] | [x] | 0.00 / 0.17 / 0.41 / 0.00 % |
| `/apple-festival-details/` | [~] | [x] | [x] | 0.00 / 0.68 / 1.12 / 0.00 %. 1024 and 768: image resampling (D-3) |
| `/moment-details/` | [x] | [x] | [x] | 0.00 / 0.34 / 0.50 / 0.00 % |
| `/your-first-bottle-of-wine-details/` | [~] | [x] | [x] | 0.00 / 0.72 / 1.11 / 0.00 %. 1024 and 768: image resampling (D-3) |
| `/download-now-details/` | [~] | [x] | [x] | 0.00 / 2.04 / 3.45 / 0.00 %. 1024 and 768: resampling of a dense halftone image (D-3) |
| `404.html` | [x] | [x] | [x] | Cargo's static not-found document, saved as served |

The page list is auto-discovered by following links; add any page Cargo has that isn't linked to `extraRoutes` in `mirror.config.json`.

### Behaviors

| ID | Behavior | Source | Status | Notes |
|---|---|---|---|---|
| B-1 | Mobile/desktop switch (aspect ratio based, not width) | Cargo runtime | [x] | Probe: matches at 1440x900, 1024x768, 768x1024, 390x844, 844x390 |
| B-2 | `--base-size` type scaling on resize | Cargo runtime | [x] | Probe: identical values at all 5 probe sizes |
| B-3 | Separate mobile header | Cargo page pins | [x] | Merge + `data-cargo-screen`. Document-level styles Cargo fills only on mobile (`#mobile-offset-styles`) are taken from the mobile capture |
| B-4 | Component widths follow container on resize | Cargo runtime | [x] | Covered by B-14 |
| B-5 | About page marquee (speed 10, ~60 px/s) | Cargo runtime | [x] | Ported Cargo's scroll-mode animation: speed x 0.1 px per 16.67 ms (60.0 px/s), wraps at max(content, width) + gutter, quarter-pixel steps. Height, width and clone offset recomputed live; probe matches |
| B-6 | Autoplaying muted looping videos on Home | Cargo media | [ ] | Cargo pauses off-screen videos; copy plays all (looks identical) |
| B-7 | Click-to-zoom on `zoomable` images | Cargo runtime | [x] | `quick-view.js`. Measured on Cargo: 222 ms zoom from the item's page rectangle (ease-in-out), backdrop fade 222 ms cubic-bezier(.4,0,.22,1), controls fade in after; padding 3rem desktop / 10px mobile; instant slide changes; arrows and keys wrap; Escape and backdrop click close; clicking the image does nothing; wheel does not scroll. Items in a gallery cycle within that gallery. Open and close states pixel-identical to Cargo at 1440 and 390. Touch swipe is approximate (not measured on a real phone) |
| B-8 | Image hover scale (`.image-hover`) | Site CSS | [ ] | Pure CSS, expected to work |
| B-9 | `.reveal-heading` animation | Site CSS | [x] | Confirmed static on Cargo: it needs `.reveal-line` children, which Cargo never creates. `.reveal` (fade up on load) is CSS and runs the same in the copy |
| B-10 | Page-to-page navigation | Cargo router | [ ] | Copy uses normal page loads. Visible difference: no in-place transition |
| B-11 | Favicon, page titles, social preview (og/twitter tags) | Cargo head | [ ] | |
| B-12 | Fonts | Owner's files | [x] | Decision D-1: all text uses Marist from `site/assets/fonts/` (variable upright and italic, weights 350 to 900). Covers every character the site uses. Compare applies the same fonts to Cargo so the rest stays checked |
| B-13 | `f-f` body class (Cargo adds it when the visitor is not on macOS or iOS) | Cargo runtime | [x] | Stripped by merge, applied per visitor by `portfolio.js` with Cargo's user-agent test |
| B-14 | Live layout: `column-set`, `gallery-columnized`, `gallery-justify`, `gallery-grid`, `marquee-set`, `bodycopy` (`--fit-height`, `--resize-parent-width`) and pinned-page padding | Cargo runtime | [x] | Ported from Cargo's bundle. Probe runs the port on Cargo's own DOM on all 8 pages at 5 sizes: every value matches. Element positions match Cargo on all 8 pages at 1440/1024/768/390 |

### Intentionally preserved (inactive on Cargo, kept inactive here)

- AOS library is loaded but `AOS.init()` never runs (it sits inside a `<script src>` tag), and no element uses `data-aos`.
- Locomotive Scroll setup in the footer page never runs (the library JS isn't loaded and `DOMContentLoaded` has already fired when Cargo inserts it).
- Commented-out light/dark button in Custom HTML, and a commented-out light-mode rule in Custom CSS.

These are kept in the markup but inactive, so the copy behaves exactly like Cargo. They come back into play under F-1 and F-2.

## Phase 3: Hosting and domain

- [ ] Site live at `https://<username>.github.io/shimkusdesign/` preview (assets use root paths, so the preview only looks right on the custom domain or a user site; use `npm run serve` locally instead)
- [x] Add custom domain `shimkusdesign.com` in repo Settings > Pages
- [x] DNS records at registrar (see `docs/DNS.md`): set in Cargo's DNS settings, domain now answers from GitHub (2026-12-02)
- [x] Verify domain in GitHub account settings: skipped by owner's choice (Cargo DNS offers no TXT records)
- [ ] HTTPS certificate issued; "Enforce HTTPS" turned on
- [ ] `Verify live site` workflow passes: shimkusdesign.com matches Cargo
- [ ] **Confirmed by Madison:** site working and hosted on the domain

## Phase 4: Cutover

- [ ] Final mirror run right before cutover (captures any last Cargo edits)
- [ ] Cargo site: owner plans to cancel it but keep the domain. Before cancelling, confirm the domain registration does not depend on the Cargo site plan, or transfer the domain out of Cargo first
- [ ] From here on `site/` is the source of truth; stop running the mirror workflow

---

## Feature queue (starts after Phase 3 is confirmed)

Each feature is built in its own files under `site/assets/portfolio/features/`, registered in `mirror.config.json` > `features`, applied with `npm run features`, and checked with `npm run compare` against the previous version so nothing else changes.

| ID | Feature | Status | Notes |
|---|---|---|---|
| F-1 | Dark / light mode toggle | Queued | Cargo had a commented-out toggle button and light-mode CSS stub; design to be agreed with Madison before building. Respect `prefers-color-scheme`, remember choice |
| F-2 | Scrolling animations and smooth scrolling | Queued | Earlier attempts on Cargo (AOS, Locomotive Scroll) never ran. Choose approach, respect `prefers-reduced-motion` |
| F-3 | Nav bar changes | Queued | Requested by the owner; details to be agreed before building. The nav lives in the pinned header pages (`U2953754916` desktop, `R2465521769` mobile) |

Add new ideas here with the next ID.

## Decisions

| ID | Decision | Status |
|---|---|---|
| D-1 | **Fonts.** Every font (Marist, Diatype, Favorit, Infini, and the system fonts the site names: Georgia, Times, Times New Roman, Inter) is replaced with Marist, using the owner's font files in `site/assets/fonts/`. Configured in `mirror.config.json` > `assets.fonts` (mode `replace`). This is a deliberate visible difference from Cargo (Diatype and Georgia text). The supplied files are named "Trial"; to swap in other licensed files, replace the two woff2 files under the same names | Decided by owner, 2026-12-02 |
| D-2 | Copy uses normal page loads instead of Cargo's in-place page switching | Accepted (static hosting) |
| D-3 | **Image sizes.** Cargo picks an image variant per screen width and pixel ratio (rendered width rounded up to 50/250 px, doubled with `q/75` on retina). The copy keeps the variants captured at 1440 and 390 for pages, and for quick-view keeps one variant per image (the largest Cargo loads at 1x on the tested screens). Same pictures, but retina screens get softer zoomed images than on Cargo, and resampling can differ slightly. Matching retina too adds several hundred MB (`quickView.devicePixelRatios: [1, 2]`); total would approach the 1 GB Pages limit | Decided by owner: keep as is (2026-12-02) |

## Change log

| Date | Change |
|---|---|
| 2026-12-01 | Tooling built and tested: capture, merge, localize, probe, compare, check, serve, portfolio runtime, workflows |
| 2026-12-02 | Repo settings applied. Probe passes at all sizes. First capture of all 8 routes committed as work in progress: media missing because freight.cargo.site returns 403 to the headless capture browser. Found frozen layout values (B-13, B-14) to port into `portfolio.js` |
| 2026-12-02 | Media captured (standard Chrome user agent, lazy media restored). Ported Cargo layout (columns, columnized/justify/grid galleries, marquee, bodycopy, pin padding, `f-f`) and quick-view (B-7); B-9 confirmed static. Probe checks all of it on 8 pages x 5 sizes: all match. Element positions match Cargo on 8 pages x 4 sizes. Merge takes mobile-only document styles; Cargo's static 404 saved verbatim; `og:url` points to the domain. Compare: tiled screenshots (Cargo unloads off-screen media) and animated images masked. Quick-view image variants localized (one per image, see D-3); site is about 330 MB |
| 2026-12-02 | Fonts replaced with self-hosted Marist (D-1); D-3 kept as is. Fresh capture with Cargo's 404. Compare: 24/32 pass, remaining 8 are image resampling at 1024/768 (accepted) |
| 2026-12-02 | Merged to `main` (Pages deploy). Added the work queue ("Next up"), session notes, and `/status` and `/next` commands (later moved to the owner's machine as `/site-status` and `/next`, out of git). Queued F-3 nav bar changes |
| 2026-12-02 | First deploy failed (deploy step could not find the upload in the same job); split upload and deploy into separate jobs, redeployed successfully. Domain is registered with Cargo |
| 2026-12-02 | DNS switched to GitHub in Cargo's DNS settings, custom domain set in Pages. Waiting for GitHub's HTTPS certificate. Domain verification skipped by owner |
