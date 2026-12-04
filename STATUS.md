# shimkusdesign.com: Status Tracker

Single source of truth for where the site stands and what comes next.
Update this file in the same commit as any change to the site or tooling.

**Legend:** `[x]` done, `[~]` in progress, `[ ]` not started, `[!]` blocked

**Current phase:** 3. Hosting and domain (site live on shimkusdesign.com over HTTPS and verified). The owner-requested features (D-4, F-1 to F-14) are pushed to `main`; waiting for the owner to confirm the live site

---

## Next up (work queue)

Run `/site-status` for a summary or `/next` to start the first open item (user-level commands in the owner's `~/.claude/commands/`, not in this repo). Work top to bottom; each item says
what "done" means. Move an item to the change log when it is done.

| # | Item | Gate | Done when |
|---|---|---|---|
| N-3 | Owner checks the live site (features pushed 2026-12-02) and confirms it works; tick Phase 3's last box | None | Owner says so in chat |
| N-4 | Owner decides on the open design questions in D-4 (MOMENT pillars and the two pull quotes) | N-3 | Decisions recorded in D-4 |

### Notes for new sessions

- Read `CLAUDE.md` first. Features go in `site/assets/portfolio/features/`, registered in `mirror.config.json` > `features`, applied with `npm run features`. Never hand-edit `site/**/index.html`.
- Cloud sessions need this repo's cloud environment, which allows the Cargo site host (`mirror.config.json` > `source`), `freight.cargo.site`, `build.cargo.site`, `type.cargo.site`, `static.cargo.site`, `cdn.jsdelivr.net` and the site's domain. In that container run localize as `NODE_USE_ENV_PROXY=1 npm run localize` (Node's fetch ignores the proxy otherwise). A local Mac needs neither.
- After a tool change, rebuild without Cargo: `node tools/capture.mjs --from-snapshots && npm run localize` (snapshots are local only, not in git; a fresh clone needs `npm run capture`).
- Since D-4 the copy intentionally differs from Cargo: compare shows differences on project pages (layout and text), small icon-only differences elsewhere, and text differences where `copyFixes` apply. Judge a compare against those, not against 0%.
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
- [x] HTTPS certificate issued; "Enforce HTTPS" turned on (certificate covers the domain and `www`, expires 2027-03-02, renewed by GitHub)
- [x] `Verify live site` workflow passes: shimkusdesign.com matches Cargo (2026-12-02: 25/32, the rest is image resampling, D-3)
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
| F-1 | Dark / light mode toggle | Built (local) | `theme-toggle`: follows `prefers-color-scheme`, sun/moon button top right, choice kept in `localStorage`. Runs in `<head>` (new `head: true` option in `apply-features`) so there is no flash. On a switch only the background fades (0.45s); text changes at once (a text fade looked glitchy to the owner); the sun and moon crossfade. The site's custom CSS sets `body` to `#121214` (an old Cargo default), which showed as a black band on short pages such as About; the body now always uses the page color (`#fafafa` light, `#111111` dark). Dark mode footer is `#161616` on `#111111`, the same small step as light mode (246 on 250); the button is centered in whichever nav bar shows. Overrides a leftover Cargo `button { left: 1540px }` rule |
| F-2 | Smooth scrolling | Built (local) | `scroll-motion`: eased wheel and trackpad scrolling (glides to the target over about 0.6s; easing factor 0.07 in `scroll-motion.js`), plus `scroll-behavior: smooth` for jumps. Touch stays native; skipped inside scrollable boxes and the quick-view; off with `prefers-reduced-motion` |
| F-3 | Nav bar | Built (local) | `nav`: links fade to 50% opacity (Cargo's grow-on-hover removed); Work before About on mobile; "Madison Shimkus" links home on mobile too (it did only on desktop); Playground added to the mobile nav (Cargo's had none), on 12 columns as name 4, Work 2, About 2, Playground 3, last column free for the theme button, checked with no overlap from 320 to 1440 wide; desktop links centered in the bar (Cargo had 0.1rem above, 2.9rem below in 50px), space above and below 23% less than that (owner asked for 5%, then 10% twice: 42.4px bar and 12.7px each side of the nav row at 1440); later made 116.8% of Cargo's (55.5px at 1440x900) and set in rem (4.3048rem) so the bar keeps that proportion to the page at every size; desktop nav words never break mid-word (`white-space: nowrap`); mobile bar padding 23% less (8.7px); nav bar (desktop and mobile) is now solid in the page color (#fafafa light, #111 dark) with no blur or difference blend, and all items, Madison Shimkus included, in the theme's strong text color (black / #fafafa) so the text is always readable |
| F-4 | Home project hover | Built (local) | `project-hover`: blur 10.08px (owner asked for 20% less than the first 14px, then 10% less again), fades in and out over 0.25s, plus 10% darken over the media, "See Project Details ↗" in white Marist 400 at 25pt; hovering the label itself fades in an underline under its words. Overlay sits inside the media link, so image and text both open the project. Hover-capable devices only |
| F-5 | Project page consistency | Built (local) | `project-layout`: reference is Your First Bottle of Wine. Same title size and spacing (title at 161px, info at 247px on 1440x900; 131 / 200 or 241 on 390), info block as categories + team / year, section labels and body in Wine's text style (18px at 1440) |
| F-6 | Load fade-ins | Built (local) | `intro-motion`: project pages title (0.1s), info (0.6s), rest (1.1s); home portrait, intro text, rest. Home rows keep their fade-up after the intro. Off with `prefers-reduced-motion`; content shows after 2.5s if the script fails |
| F-7 | Typo fixes | Built (local) | `mirror.config.json` > `copyFixes`, applied by `npm run features`. UGG: perception, surprisingly, its inception, it's through, representing. MOMENT: essential, usability, two closing quotes. Wine: barrage, "is a print", "and lead them". Download Now: "origins, consequences", "Flip". About: '80s. Team lines unified to "Team—Name". Names untouched |
| F-8 | Mobile home project spacing | Built (local) | `home-layout`: 23% more space between projects in the mobile layout (owner asked for 15%, then 7% more: 37.8 to 46.5px at 390 wide; the shorter UGG-to-Apple Festival gap 30.8 to 37.9px). Applies wherever Cargo's mobile layout shows, which includes portrait tablets |
| F-9 | Home illustration wiggle | Built (local) | `home-layout.css`: the intro illustration wiggles (0.6s, up to 4 degrees) on hover; hover devices only, off with `prefers-reduced-motion`. Desktop: the illustration and intro text share one center line (typed line breaks above the text dropped); mobile: the illustration is centered over the text |
| F-10 | Project categories match home | Built (local) | `copyFixes`: project page info uses the home page labels. UGG "Visual Identity, Motion Design", Apple Festival "Event Design + Management", MOMENT "UI/UX Design", Wine "Information Design, UI/UX Design"; Download Now already matched |
| F-11 | MOMENT layout | Built (local) | `moment-layout`: section titles, taskflow names and pillar names in the home page grey (rgb 136, both themes, all sizes); persona images the same size, more space after "College Student, 20" on mobile; pillars as a two-column grid, image above text, text at the heading size; each section's text under its image (desktop and mobile); on mobile each taskflow description sits right under its video; four images shown smaller inside a frame of their full size (two at 65% on black, Stickers and Color-Mood at 80% on their own background); desktop pillar columns 4 of 12 grid columns each |
| F-12 | Project images share the content edges | Built (local) | `project-media`, all project pages: single images fill the content width (MOMENT Interaction Model and Time-based Arrangement; Download Now's centered and narrow images); Download Now's two staggered images (book spread and draft) become an even-height pair; every gallery uses the 1rem gap (Wine's were 0.5rem). Images inside column layouts (MOMENT personas, pillars, taskflows) keep their columns. Measured at 1440, 1024 and 390: every image row spans the content edges |
| F-13 | About "That's me!" drawing | Built (local) | `about-peek`: the owner's GIF (original in `source-art/`) with its white background made transparent and a white band kept around the drawing (`tools/gif-decode.mjs`, `tools/gif-outline.cjs`, outline 6px, close 16px), so it reads on the dark page like the home illustration. The GIF is cropped to the drawing, so her lowest line sits exactly on the photo's bottom border at every size; on desktop it straddles the photo's right border (49% of the photo's width), on mobile the same corner alignment, with the photo at 78.26% of the column so the drawing (37% of the photo) fits beside it. Clear of the text at 1024 to 1920 wide |
| F-14 | About text, experience and links | Built (local) | `about-layout`: text block about 8 words a line (22.5em measure; 7 to 9 words at 900 to 1920 wide and on tablets; phones use the full width). A Currently / Previously column to its right, headings in the home grey (rgb 136), University of Washington shortened to UW; the list is in `about-layout.js` > `EXPERIENCE`. Email and LinkedIn sit one blank line under the text (1.4em) and move under the experience column whenever they would come within 12px of the drawing (checked on load and every resize; at 900x1000 they move) |
| F-15 | Page fade-ins (Playground, About, project pages) | Built (local) | `reveal` (replaces `playground-reveal`): blocks fade up 18px with the home easing, 0.75s each, 0.45s apart on load; images fade up 0.36s as they scroll into view, left to right 0.216s apart when several appear together, the ones in view on load starting with the block above them. Playground: title (Cargo's own animation), Context block, then images. About: photo with the drawing, then the text column, then the experience column 0.216s later. Project pages: title, info, then the rest of the page at 0.9s, with images on scroll. intro-motion's project-page branch never ran (project pages are not `stacked-page`), so these pages had no load fade before |

Add new ideas here with the next ID.

## Decisions

| ID | Decision | Status |
|---|---|---|
| D-1 | **Fonts.** Every font (Marist, Diatype, Favorit, Infini, and the system fonts the site names: Georgia, Times, Times New Roman, Inter) is replaced with Marist, using the owner's font files in `site/assets/fonts/`. Configured in `mirror.config.json` > `assets.fonts` (mode `replace`). This is a deliberate visible difference from Cargo (Diatype and Georgia text). The supplied files are named "Trial"; to swap in other licensed files, replace the two woff2 files under the same names | Decided by owner, 2026-12-02 |
| D-2 | Copy uses normal page loads instead of Cargo's in-place page switching | Accepted (static hosting) |
| D-4 | **First features before Phase 3 sign-off.** The owner asked for F-1 to F-7 on 2026-12-02, so the copy no longer has to match Cargo on those points (CLAUDE.md rule 1 is lifted for them). Open questions for the owner: MOMENT's four pillar headings now share one size (were 32.5 and 25.5px); the pull quotes on Apple Festival and MOMENT were left as they are (no equivalent on Wine) | Requested by owner 2026-12-02; pull quotes open |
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
| 2026-12-02 | N-1 done: certificate approved (domain and `www`, expires 2027-03-02), HTTPS enforced, domain served by GitHub. N-2 done: `Verify live site` on shimkusdesign.com 25/32 (laptop and tablet image resampling, D-3); `/apple-festival-details/` at 1024 passes live (0.32%) |
| 2026-12-02 | Built owner-requested features F-1 to F-7 locally (D-4): light/dark mode, smooth scrolling, nav hover, home project hover, project page consistency, load fade-ins, typo fixes. `apply-features` gained `head` scripts and `copyFixes`. Check: 0 problems. Compare: `/` 4/4 pass (0.03 / 0.01 / 0.14 / 0.01 %); `/about/` 0.02 to 0.03 % (toggle icon) plus the '80s text fix; `/ugg-details/` 10 to 17 % from the intended header spacing (page 20 to 46px taller) and the typo fixes. No missing fonts or console errors |
| 2026-12-02 | Owner feedback: theme switch now fades the same both ways, icon crossfade, button centered in the nav bar; nav feature renamed `nav`: Work before About on mobile, desktop links centered in the bar, mobile bar see-through like desktop (no white bar in dark mode); home hover blur 11.2px. Check: 0 problems. Compare: `/` 0.09 / 0.16 / 1.42 / 2.67 % (tablet and phone: nav order and the see-through mobile bar; same words, new order); `/about/` 0.07 to 0.14 %, text differs only by the '80s fix. No missing fonts or console errors |
| 2026-12-02 | Owner feedback: no color fade on theme switch (icons still crossfade); dark mode footer `#161616` (same contrast step as light mode); nav space above and below 5% less (desktop 17.0 to 16.2px, mobile padding 11.4 to 10.9px), still centered. Check: 0 problems. Compare `/about/`: 0.48 / 0.75 / 0.75 / 1.14 % (page starts 1.5 to 2px higher under the shorter bar), text differs only by the '80s fix; no missing fonts or console errors |
| 2026-12-02 | Owner feedback: background fades again on theme switch (text instant); nav space 10% less again (14.6px each side at 1440, 9.7px on mobile); stronger smooth scrolling (eased wheel and trackpad, `scroll-motion.js`). Check: 0 problems. Compare `/about/`: 0.64 / 0.93 / 0.94 / 1.81 % (page starts 3 to 5px higher under the slimmer bar), text differs only by the '80s fix; no missing fonts or console errors |
| 2026-12-02 | Owner reported a black background on About: the site's custom CSS sets `body { background-color: #121214 }`, visible below short content on tall screens. `theme-toggle.css` now sets the body to the page color in both themes. Check: 0 problems. Compare `/about/` unchanged (0.64 / 0.93 / 0.94 / 1.81 %; the test screens are not tall enough to show the band), text differs only by the '80s fix; no missing fonts or console errors |
| 2026-12-02 | Nav space above and below 10% less again (row 14.1 to 12.7px at 1440, 9.7 to 8.7px on mobile), still centered. Check: 0 problems. Compare `/about/`: 0.72 / 0.97 / 1.00 / 2.15 % (page starts higher under the slimmer bar), text differs only by the '80s fix; no missing fonts or console errors |
| 2026-12-02 | Home hover blur 10% less (11.2 to 10.08px) and faster (0.35 to 0.25s). Check: 0 problems. Compare `/`: 2.56 / 3.47 / 4.71 / 6.54 % (the slimmer nav moves the whole page up about 8px; tablet and phone text order is the nav swap); no missing fonts or console errors |
| 2026-12-02 | Home hover label now reads "See Project Details ↗" (space before the arrow). Features README brought up to date. Check: 0 problems. Hover-only change, so compare screenshots are unaffected |
| 2026-12-02 | F-8: 15% more space between projects on the mobile home page (`home-layout.css`). Check: 0 problems. Compare `/`: 2.55 / 3.47 / 5.39 / 7.21 % (desktop and laptop unchanged; tablet and phone also have the extra space, page 16 to 25px taller); no missing fonts or console errors |
| 2026-12-02 | Mobile home project spacing 7% more again (43.5 to 46.5px). Check: 0 problems. Compare `/`: 2.55 / 3.47 / 6.55 / 8.35 % (desktop and laptop unchanged; tablet and phone pages 28 to 44px taller); no missing fonts or console errors |
| 2026-12-02 | Playground link added to the mobile nav (`nav.js`), visible and clear of the theme button at 320, 360, 375, 390, 430, 600, 768, 820 and 1024 wide portrait, landscape phone, laptop and desktop. Check: 0 problems. Compare `/about/`: 0.72 / 0.97 / 1.01 / 2.19 %; text adds "Playground" on tablet and phone, plus the '80s fix; no missing fonts or console errors |
| 2026-12-02 | "Madison Shimkus" links home on mobile; home illustration wiggles on hover (F-9); project page categories match the home page (F-10). Check: 0 problems. Compare `/moment-details/`: 19.58 / 21.30 / 15.65 / 16.14 % (F-5 layout and type, page 168 to 353px taller), text differences all intended (UI/UX Design, Team—, typo fixes, mobile Playground); no missing fonts or console errors |
| 2026-12-02 | F-11: MOMENT layout (`moment-layout`): grey section titles, equal persona images, two-column pillars, text under images, taskflow text under videos on mobile. Check: 0 problems. Compare `/moment-details/`: 18.50 / 19.30 / 15.05 / 15.72 % (owner-requested layout), text differences unchanged and intended (UI/UX Design, Team—, typo fixes, mobile Playground); no missing fonts or console errors |
| 2026-12-02 | F-12: project page images line up on the content edges (`project-media`). Check: 0 problems. Compare (desktop / laptop / tablet / phone): UGG 8.38 / 8.36 / 16.58 / 8.77 %, Apple Festival 44.08 / 44.22 / 44.01 / 40.69 % (same with the feature off, so not from this change), MOMENT 19.60 / 19.55 / 15.05 / 15.72 %, Wine 11.51 / 13.68 / 15.34 / 14.96 %, Download Now 41.10 / 48.76 / 50.26 / 46.13 % (25.11 / 28.81 / 37.82 / 39.14 % without it; pair and full-width images); text differences unchanged; no missing fonts or console errors |
| 2026-12-02 | Home intro: illustration and text centered on one line on desktop (equal centers at 1024, 1280, 1440, 1920 and 2560 wide), illustration centered over the text on mobile (`home-layout.css`). Check: 0 problems. Compare `/`: 2.64 / 6.31 / 6.57 / 8.37 % (desktop 8px and laptop 32px shorter, since the text no longer sits below the illustration); no missing fonts or console errors |
| 2026-12-02 | Owner approved pushing: features F-1 to F-12 merged with the remote STATUS update and pushed to `main` (Pages deploy). Next: owner confirms the live site (N-3) |
| 2026-12-02 | Owner feedback: home hover label 15% bigger (20 to 23px); desktop nav space 10% more (bar 42.4 to 44.9px at 1440, still centered; mobile unchanged); Download Now's last image removed (`project-media.js` > `REMOVED`, with the breaks above it). Check: 0 problems. Compare `/`: 2.05 / 6.10 / 6.57 / 8.37 %; `/download-now-details/`: 47.13 / 51.19 / 45.20 / 41.72 % (page about 1,190px shorter at 1440 without the image); no missing fonts or console errors |
| 2026-12-02 | Owner feedback: home hover label 20pt (26.7px); desktop nav space 15% more again (bar 44.9 to 49.1px at 1440, 16.5px above and below the links, theme button still centered; mobile unchanged). Check: 0 problems. Compare `/`: 0.92 / 5.63 / 6.57 / 8.37 %; no missing fonts or console errors |
| 2026-12-02 | Owner feedback: home hover label 25pt (33.3px); desktop nav space 20% more again (bar 49.1 to 55.5px at 1440, 19.8px above and below the links, theme button centered, content still clear of the bar; mobile unchanged). Check: 0 problems. Compare `/`: 2.15 / 5.04 / 6.57 / 8.37 %; no missing fonts or console errors |
| 2026-12-02 | F-13: "That's me!" drawing on the About photo (`about-peek`), transparent with a white outline for dark mode. Check: 0 problems. Compare `/about/`: 0.72 / 1.09 / 1.01 / 2.19 % (the photo is an animated GIF, which compare masks, so the drawing barely registers); no missing fonts or console errors |
| 2026-12-02 | Owner feedback on About: drawing cropped so its cut-off edge lands on the photo's bottom border (it floated about 15px above); text block widened to about 11 words a line; links under the text, moving to a right-hand column if they would touch the drawing (F-14). Check: 0 problems. Compare `/about/`: 0.72 / 1.05 / 0.99 / 2.19 % (the wider text makes tablet and phone pages shorter); no missing fonts or console errors |
| 2026-12-02 | Owner feedback: the drawing's torso line tip now sits on the photo's bottom-right corner pixel on desktop. `tools/gif-outline.cjs` shifts the two frames so their tips coincide (they were 3px apart), crops the GIF so the tip is its bottom row, and reports the tip's position (24.939% across); `about-peek.css` places that point on the corner. Measured at 900 to 1920 wide: within 0.01px. Mobile keeps the drawing inside the corner (no room beside a full-width photo). Check: 0 problems. Compare `/about/`: 0.76 / 1.10 / 0.99 / 2.19 %; no missing fonts or console errors |
| 2026-12-02 | Owner feedback: the drawing's torso is filled white between the torso line and the photo's edge, down to the corner (it showed the page color). `tools/gif-outline.cjs` with `EDGE=1` treats the tip's column as the photo edge when filling. Check: 0 problems. Compare `/about/`: 0.76 / 1.10 / 0.99 / 2.19 %; no missing fonts or console errors |
| 2026-12-02 | Owner request: About blurb at 7 to 9 words a line; new Currently / Previously column to its right with grey headings (F-14). Check: 0 problems. Compare `/about/`: 1.05 / 1.53 / 5.28 / 4.35 %; text differs by the new column, as intended; no missing fonts or console errors |
| 2026-12-02 | Owner feedback: company names in italics and "UW" in the About experience list; on mobile the photo is 78.26% of the column so the drawing's torso tip sits on its bottom-right corner as on desktop (exact at 320 to 768 wide, no sideways scrolling). Check: 0 problems. Compare `/about/`: 1.02 / 1.49 / 5.57 / 1.91 %; no missing fonts or console errors |
| 2026-12-02 | Owner feedback: no italics in the About experience list; Email / LinkedIn moved up one line (one blank line above them instead of two). Check: 0 problems. Compare `/about/`: 1.00 / 1.47 / 4.31 / 1.98 %; no missing fonts or console errors |
| 2026-12-02 | Owner request: hovering the home "See Project Details" label itself fades in an underline under the words (0.25s); hovering the rest of the image does not. Check: 0 problems. Hover-only change, so compare screenshots are unaffected (`/`: 2.15 / 5.04 / 6.57 / 8.37 %, same causes as before: nav height and intro centering) |
| 2026-12-02 | Owner request: the Japanese words in the Apple Festival title (りんご祭り) use the body text's font stack (Georgia, serif) so they draw in the same system mincho as みんなが集まり… instead of the sans fallback under Marist (`project-layout.css`). Check: 0 problems. Compare `/apple-festival-details/`: 45.76 / 46.65 / 44.01 / 40.69 %, in line with the earlier ~44 % from the image layout changes; no missing fonts or console errors |
| 2026-12-02 | Owner request: the desktop nav bar keeps the proportion approved on the laptop at every screen size. Its height was a near-fixed 55 to 56px while the page scales with the window, so it looked tall on smaller screens; it is now 4.3048rem (55.54px at 1440x900, 47.4px at 1024x768, 38.8px at 800x630, 66.7px at 1920x1080), with the links centered. Nav links no longer break mid-word ("Playgroun" / "d"); no wraps or collisions with the next link or theme button at 40 sizes from 500 to 1920 wide. Check: 0 problems. Compare `/`: 2.21 / 5.81 / 6.57 / 8.37 % (1024 up from 5.04 because the bar is shorter there); no missing fonts or console errors |
| 2026-12-02 | Owner requests on MOMENT (F-11): Time-based Arrangement and Customizable Widgets images at 65% on a black frame the size they had; Stickers and Color-Mood images at 80% on a frame in their own background color (rgb(244, 243, 237) and rgb(255, 253, 243), sampled from the image edges, no visible seam); frames keep the old size exactly (e.g. 1384 x 919 and 1384 x 815 at 1440). Desktop Experience Pillars columns 4 of 12 grid columns each instead of 6, so the second starts a third across (492px at 1440, was 724); pillar text stays on one line from 900 to 1920 wide; mobile unchanged. Check: 0 problems. Compare `/moment-details/`: 24.51 / 23.61 / 17.21 / 17.57 % (owner-requested layout); no missing fonts or console errors |
| 2026-12-02 | Owner feedback: MOMENT taskflow titles (Color of the Day, Question of the Day, Memories) line up with the top of their videos on desktop. Typed blank lines above the videos and texts are hidden, and the text moves up by the space above the title capitals, so cap tops are within 0.2px of the video tops from 900 to 1920 wide (they were 17px off either way, and 5px for Memories). Mobile unchanged. Check: 0 problems. Compare `/moment-details/`: 24.55 / 24.08 / 17.21 / 17.57 %; no missing fonts or console errors |
| 2026-12-02 | Owner request after readability feedback: nav bar text was hard to read over images (difference blend). Bar is now solid, white (#fafafa) in light mode and black (#111) in dark, on desktop and mobile, with no blur or blend; every nav item, Madison Shimkus included, uses the theme's strong text color (black / #fafafa). An automatic contrast-adjusting version was tried first and dropped at the owner's request. Check: 0 problems. Compare `/`: 2.87 / 6.26 / 5.41 / 6.51 %; no missing fonts or console errors |
| 2026-12-03 | Owner request: Playground images fade up as they scroll into view, like the home page projects, and the Context block fades in after the PLAYGROUND title (F-15). Image fades shortened twice on request (0.75s to 0.45s to 0.36s). Check: 0 problems. Compare `/playground/`: 11.12 / 8.18 / 13.22 / 13.62 %, the same with and without this change (the gap from the 0.01 to 1.11 % parity numbers comes from the solid nav bar); text identical apart from the mobile Playground nav link; no missing fonts or console errors |
| 2026-12-03 | Owner request: About fades in photo and drawing first, then the two columns; project pages fade in title, info, then content, with images fading up as they scroll into view. Merged with the Playground fade-ins into one `reveal` feature (F-15). All 7 pages at 1440 and 390 wide: nothing left hidden after scrolling, no page errors. Check: 0 problems. Compare: see next row |
| 2026-12-03 | F-15 compare: `/about/` 1.00 / 1.36 / 4.28 / 1.99 % (in line with its last run); `/ugg-details/` 12.92 / 13.46 / 16.09 / 8.50 %, and 12.92 / 12.99 / 16.09 / 8.50 % with `reveal` turned off, so the gap from parity comes from earlier owner changes (nav bar, project layout and copy fixes), not the fades. Text differences are the owner's copy fixes and the mobile Playground link; no missing fonts or console errors |
| 2026-12-03 | Owner request: every project page paragraph wraps at the same width, Apple Festival's. Rows with a short label and a paragraph (all 5 project pages, MOMENT captions included) are set to label 2 columns, paragraph 9, one empty (`project-layout.js` > `SECTION_SPANS`); at 1440 every paragraph runs from 260 to 1297px, at 1024 from 190 to 916px. Mobile unchanged (rows stack full width). Check: 0 problems. Compare: `/ugg-details/` 14.36 / 17.23 / 16.09 / 8.50 % (was 12.92 / 13.46: the wider paragraph), `/your-first-bottle-of-wine-details/` 33.40 / 39.04 / 12.91 / 13.40 %, `/download-now-details/` 47.15 / 51.96 / 44.75 / 41.55 % (mostly the image the owner removed on 2026-12-02); no missing fonts or console errors |
| 2026-12-03 | Owner request: project page paragraphs follow 8 to 12 words a line instead of Apple Festival's width. Paragraphs next to a section label keep the shared start (label 2 columns, paragraph up to 9) and are capped at 27 text sizes (`project-layout.css` > `--project-measure`, about 490px at 1440): 9.6 words a line on average at 768 to 1920 wide, 89% of full lines 8 to 12, a few 6, 7, 13 or 14 from long or short words (owner: 13 or 14 is fine); phones fill their narrower column. Check: 0 problems. Compare: `/ugg-details/` 18.14 / 13.43 / 7.27 / 18.66 %, `/apple-festival-details/` 54.56 / 52.13 / 43.16 / 39.52 % (narrower paragraphs make the page about 400px taller, shifting everything below); text differs only by the copy fixes; no missing fonts or console errors. Proofreading: 18 copy fixes approved by the owner added to `copyFixes` (UGG 4, MOMENT 5, DOWNLOAD NOW 2, Wine 7); the space before "Flip through" separates it from its icon, so it stays |
| 2026-12-03 | Owner feedback: 8 to 12 words looked too narrow on desktop; paragraphs now 14 to 18 words a line (`--project-measure` 43, about 780px at 1440). 15.8 words a line on average from 1280 to 1920 wide, 81% of full lines 14 to 18, most others 13 or 19; at 1024 and 768 the 9-column paragraph is narrower than the measure (14.7 and 11.2 words). Check: 0 problems. Compare: `/apple-festival-details/` 53.17 / 48.55 / 42.18 / 39.52 %, `/your-first-bottle-of-wine-details/` 26.85 / 38.66 / 24.67 / 30.52 % (narrower paragraphs and the copy fixes move everything below them); no missing fonts or console errors |
| 2026-12-04 | Owner request: Playground's painting of a girl by a torii gate (`art3.jpeg`, hash Y3252914684845980324871031457347) removed, through `project-media.js` > `REMOVED`, which now also runs on Playground (removal only). Fixed the removal so it never takes neighbouring images as blank lines. 15 images left at 1440 and 390 wide, none hidden. The gallery keeps Cargo's column order, so the left column now ends about 1000px below the middle one. Check: 0 problems. Compare `/playground/`: 28.04 / 26.62 / 26.35 / 23.27 % (page 3407px tall at 1440, was 3063); `/download-now-details/` unchanged; no missing fonts or console errors |
