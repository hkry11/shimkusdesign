# shimkusdesign.com

Portfolio of Madison Shimkus, a 1:1 static copy of
[madisonshimkus.cargo.site](https://madisonshimkus.cargo.site), hosted on GitHub Pages.

- **Status and roadmap:** [STATUS.md](STATUS.md)
- **First-time setup:** [docs/SETUP.md](docs/SETUP.md)
- **Domain / DNS:** [docs/DNS.md](docs/DNS.md)

## How it works

Cargo 3 builds each page in the browser with JavaScript, so a normal download gives empty pages.
The tooling opens every page in a real browser, waits for Cargo to finish rendering, and saves
the finished page, including Cargo's components as Declarative Shadow DOM. It captures each page
at desktop and mobile size, because Cargo builds a different layout for each.

```
Cargo site ──probe──▶ measure Cargo runtime (sizing, mobile switch, marquee)
           ──capture─▶ desktop + mobile render ──merge──▶ site/<page>/index.html
                                                 ──localize──▶ site/assets/remote/ (images, video, CSS)
site/ ──check──▶ offline audit      site/ ──compare──▶ screenshots vs Cargo at 4 sizes
```

`site/assets/portfolio/portfolio.js` reproduces the parts of Cargo's runtime the static
pages still need: the mobile/desktop switch, type scaling, the `f-f` class, live layout for
columns, galleries (columnized, justify, grid), pinned-page spacing and the marquee.
`site/assets/portfolio/quick-view.js` reproduces Cargo's click-to-zoom view. Both are ports
written from measurements and Cargo's formulas; Cargo's own JavaScript is not shipped.
`npm run probe` runs them against the live Cargo site and fails if any value differs.

The capture browser presents itself as regular Chrome (`browser.standardUserAgent` in
`mirror.config.json`), because Cargo's image server rejects the headless user agent.
Cargo swaps off-screen images back to placeholders, so the capture records each image's
real source while scrolling and restores it before saving.

## Layout

| Path | What |
|---|---|
| `site/` | The website exactly as deployed |
| `site/assets/portfolio/` | Portfolio runtime, quick-view, `media.json` (image sizes for quick-view) and (later) feature files |
| `site/_mirror/` | Manifests from the last mirror run |
| `tools/` | Mirror, audit and comparison tools |
| `mirror.config.json` | Source URL, domain, viewports, thresholds, features |
| `.github/workflows/` | Mirror (opens a PR), deploy, live verification |

## Commands

| Command | Does |
|---|---|
| `npm run mirror` | Probe + capture + download assets from Cargo |
| `node tools/capture.mjs --from-snapshots` | Rebuild pages from the last capture after a tool change (no Cargo access), then run `npm run localize` |
| `npm run check` | Offline audit of `site/` |
| `npm run serve` | Preview at http://localhost:4173 |
| `npm run compare` | Cargo vs local copy, report at `reports/compare/index.html` |
| `npm run compare:live` | Cargo vs shimkusdesign.com |
| `npm run features` | Apply enabled features from `mirror.config.json` to all pages |
