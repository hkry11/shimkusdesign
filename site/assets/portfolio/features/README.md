Feature files live here. See STATUS.md "Feature queue" and CLAUDE.md rule 3.

| Feature | Files | What it does |
|---|---|---|
| theme-toggle | `theme-toggle.css`, `theme-toggle.js` (in `<head>`) | Light / dark mode. Follows `prefers-color-scheme` until the visitor clicks the sun / moon button (top right); the choice is kept in `localStorage` |
| scroll-motion | `scroll-motion.css`, `scroll-motion.js` | Eased wheel and trackpad scrolling plus `scroll-behavior: smooth` for jumps (off with `prefers-reduced-motion`; touch stays native) |
| nav | `nav.css`, `nav.js` | Nav links fade to 50% opacity on hover; Work before About on mobile; Playground link and a linked name on mobile; links centered in a slimmer bar; mobile bar see-through like desktop |
| project-hover | `project-hover.css`, `project-hover.js` | Home: blurred, darkened overlay with "See Project Details ↗" on project media; the label underlines when hovered. Blur and text size are CSS variables in `project-hover.css` |
| replaced-media | `replaced-media.js` | Swaps the video and still of media the owner replaced, wherever it appears (`REPLACED`; files in `media/`). The Ringo Matsuri logo animation on the home page and the Apple Festival page |
| video-pause | `video-pause.js` | Videos play only while on screen: the hidden desktop or mobile copy of each video and videos scrolled out of view are paused, so they stop decoding in the background |
| home-layout | `home-layout.css` | Mobile home: 23% more space between projects; the intro illustration wiggles on hover and is centered with the intro text |
| project-layout | `project-layout.css`, `project-layout.js` | Project pages: same title, info block, spacing and text styles on every page, using "Your First Bottle of Wine" as the reference |
| project-media | `project-media.css`, `project-media.js` | Project pages: single images fill the content width, two adjacent images become an even-height pair, all galleries use a 1rem gap, so every image row shares the same left and right edges. Images the owner removed are listed in `REMOVED` |
| body-copy | `body-copy.js`, `body-copy.css` | Paragraphs and descriptions on all pages, slightly greyer (`--body-copy`, one value per theme) and 15% smaller (`--body-copy-size`) than titles |
| mobile-spacing | `mobile-spacing.js`, `mobile-spacing.css` | Project pages, mobile mode only: replaces the typed line breaks after text with fixed gaps (`--mobile-gap-*`). Runs after `moment-layout` |
| ringo-media | `ringo-media.js` | Apple Festival only: media the owner added (`ADDED`; files in `media/`): the flyer front and back above the stickers, and the festival video between "The Solution" and the flyer. The video is muted, loops, and is only downloaded when it comes near the screen (`video-pause`) |
| ringo-gallery | `ringo-gallery.css`, `ringo-gallery.js` | Apple Festival only: the photo grid at the end becomes a mix of sizes (dancers full width, then kids large with menu and poster stacked beside it, then the crowd large with the cutout and flag photos stacked beside it). Photos keep their proportions; the stacks end level with the large photo. One photo per row on phones. Layout in `LAYOUT` |
| playground-gallery | `playground-gallery.js` | Playground: takes out images the owner removed (`REMOVED`), adds the owner's added images (`ADDED`, at the start, a position or under another image; files in `media/` or a looping part of a Vimeo video) and places them so the three columns end evenly, each image at its own proportions |
| moment-layout | `moment-layout.css`, `moment-layout.js` | MOMENT only: section titles and pillar names in the label color of the other projects, equal persona images, pillars in two columns, text under its image; taskflow text under each video on mobile |
| about-layout | `about-layout.css`, `about-layout.js` | About: text block about 8 words a line; Currently / Previously column to its right (list in `EXPERIENCE`); Email / LinkedIn under the text, or under that column if they would touch the drawing |
| about-peek | `about-peek.css`, `about-peek.js`, `about-peek.gif` | About: the "That's me!" drawing (cropped to the drawing) on the photo's bottom border, across its right edge on desktop and in the corner on mobile. The GIF is made from `source-art/Madison-About-Point.gif` with `tools/gif-decode.mjs` and `tools/gif-outline.cjs` |
| intro-motion | `intro-motion.css`, `intro-motion.js` | Load fade-ins. Project pages: title, info, then the rest. Home: portrait, intro text, then the rest |
| reveal | `reveal.css`, `reveal.js` | Fade-ups. Playground: Context after the title, then images. About: photo and drawing, then the text and experience columns. Project pages: title, info, then the rest. Images fade up as they scroll into view, left to right when several appear together |

Text corrections are not a feature file: they are listed in `mirror.config.json` > `copyFixes`
and applied to page text by `npm run features`.
