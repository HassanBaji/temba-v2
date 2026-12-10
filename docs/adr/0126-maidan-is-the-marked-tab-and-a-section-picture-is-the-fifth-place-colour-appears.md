# Maidan is the marked tab, and a section picture is the fifth place colour appears

**Status:** accepted for the owner's design of 2026-12-10 ("Temba sports community app, Maidan", `.scratch/design/maidan/Maidan.html`). Spec: `.scratch/maidan/spec.md`. Amends [ADR-0106](./0106-a-series-badge-is-the-third-place-colour-appears.md) and [ADR-0124](./0124-the-app-is-in-one-sport-at-a-time.md) (where colour may appear).

The Challenges tab was one of five equal tabs, and its screen was a board. The owner's design turns it into Maidan (الميدان): the competitive side of Temba, with its own sections (My team, Play, Requests, and later Competitions and the Season). Two things in that design break rules the App holds everywhere else. The Maidan tab is drawn as a solid block on every screen, not only when it is active. And each section opens with a picture in colour, in an App that is black and white.

## Decision

- **Maidan is the middle tab and it is always marked.** The order on both client Apps is Home, Games, Maidan, Groups, Profile. Maidan is a block filled with `ink`, its icon in `paper`, lifted over the top edge of the bar, whichever tab is active. The other four keep the thin line above the active one. When Maidan is active only its label changes: it takes `ink` and the heavier weight.
- **The block is `ink`, not Solid.** It is black in light and light in dark, so it stands off the bar in both Color schemes. Solid (`control`, ADR-0084) is a dark grey in dark and would sink into the bar.
- **It is the only marked tab.** A second one would make the mark mean nothing.
- **A section picture is data, like a Bib, a Mark coin, a Series badge and the Sport coin.** Each Maidan section has one picture: a band of colour with a drawing on it, at the top of its hub card and of its page. Its colours appear only inside the picture, and in the small square that stands for the section beside each of its actions. No button, bar, background, text, count or stepper takes a section colour, and no theme token is derived from one.
- **The colours are the coins' own.** A section takes one of the six two-tone colours of the Series badges (`disc` and `shade`): My team blue, Play red, Requests purple, and later Competitions gold and the Season teal. Nothing new is added to the palette.
- **Pictures ship as data in `@repo/design-tokens`** (`src/maidan.ts`, `@repo/design-tokens/maidan`), beside the coins: each is a list of circles, rectangles and paths in a 320 by 140 viewBox, every element painted in one of three tones (`disc`, `shade`, `light`). My team and Play have a padel and a football drawing; the others are shared. Each client draws them through one `MaidanPicture` primitive (`react-native-svg` on mobile, inline SVG on web) and never imports an SVG file or a bitmap.
- **A picture keeps its colours in both Color schemes; only its light tone moves.** `disc` and `shade` are fixed. `light` is read from the `onControl` role, `#ffffff` in light and `#e6e6e6` in dark, because nothing in dark is `#ffffff` (ADR-0064).
- **The Game mode pictures are black and white.** Versus and Rush are drawn from Color roles (`ink`, `wash`, `dimrule`) and `Hatch`. Colour says which section you are in, not which mode you play.
- **"Not yet" stays `Hatch`.** The steps of a request that have not happened are hatched; a section that has not shipped has no card.
- **Pictures are decorative to assistive technology.** The title beside one carries the section's name.
- **The hex-literal lint stays.** Section colours live in the tokens Package, where hex literals are allowed.

**Considered options**: black and white pictures (five cards of the same weight with nothing to tell a section by; the design leans on colour to make Maidan a place with rooms); a colour per section as a theme token (it would leak into buttons and text within a release); new colours for Maidan (a second palette to keep readable on black and on white, when the six coin colours already are); marking the active tab only, as before (Maidan would read as one more tab; the owner asked for it to be the highlighted section in the nav bar).

## Consequences

- The places colour appears become five: a Bib, a Mark coin, a Series badge, the Sport coin, a Maidan section picture.
- A design review of any surface asks: is this colour inside a Bib, a coin, a badge or a section picture, or a swatch or square that stands for one? If not, it is a defect.
- Adding a section means adding its picture and its colour to the tokens data and its name to both Message catalogs; the tokens test guards the shape.
- The tab bar is no longer five identical items. Its tests cover the marked block, and a screen that hides the tab bar hides the block with it.
- Competitions and the Season already have their pictures in the tokens; their cards appear when those sections are specified.
