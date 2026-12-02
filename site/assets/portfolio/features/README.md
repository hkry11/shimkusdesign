Feature files live here. See STATUS.md "Feature queue" and CLAUDE.md rule 3.

| Feature | Files | What it does |
|---|---|---|
| theme-toggle | `theme-toggle.css`, `theme-toggle.js` (in `<head>`) | Light / dark mode. Follows `prefers-color-scheme` until the visitor clicks the sun / moon button (top right); the choice is kept in `localStorage` |
| scroll-motion | `scroll-motion.css` | `scroll-behavior: smooth` (off with `prefers-reduced-motion`) |
| nav-hover | `nav-hover.css` | Nav links fade to 50% opacity on hover instead of Cargo's grow effect |
| project-hover | `project-hover.css`, `project-hover.js` | Home: blurred, darkened overlay with "See Project Details↗" on project media. Blur and text size are CSS variables in `project-hover.css` |
| project-layout | `project-layout.css`, `project-layout.js` | Project pages: same title, info block, spacing and text styles on every page, using "Your First Bottle of Wine" as the reference |
| intro-motion | `intro-motion.css`, `intro-motion.js` | Load fade-ins. Project pages: title, info, then the rest. Home: portrait, intro text, then the rest |

Text corrections are not a feature file: they are listed in `mirror.config.json` > `copyFixes`
and applied to page text by `npm run features`.
