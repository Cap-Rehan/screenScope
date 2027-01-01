# ScreenScope

A short interactive guide to IMAX framing, cinema seats and local screens.

- **Compare frames** at 2.39, 1.90 and 1.43 using centre crops of the same illustration. The area changes assume a fixed width and do not describe the actual Dune release.
- **Try a seat** in the [Priya IMAX reconstruction](research_notes/priya-imax.md). The 21 × 11 m screen and booking layout come from references. Room depth, slope, screen curvature and eye positions are estimates. The chart includes 314 numbered seats and two accessible positions. Only the numbered seats are simulated.
- **Find a screen** across Delhi NCR, Chandigarh Tricity, Mumbai MMR, Bengaluru, Hyderabad and Chennai. Choose a curated film or a presentation format, optionally match your nearest listed city locally, share the URL, or compare two screens side by side. Replay resets the frame and seat while keeping the finder selections.

The opening and seat viewer share one on-demand Three.js canvas. On desktop, the projector opens, scrolling moves the camera and expands the frame in three steps, and replay restarts the sequence. Compact and touch-first layouts use direct controls. The frame comparison uses HTML and CSS. Without WebGL, a top-down diagram shows the selected seat and its horizontal viewing angle. Reduced motion skips the opening reveal and camera transitions.

## Local development

Use Node 22.12 or newer and npm.

```bash
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

Direct links use `#frame`, `#priya` and `#screens`. Pushing to main deploys to GitHub Pages through [the deployment workflow](.github/workflows/deploy.yml).

## Artwork and research

The [Dune: Part Two promotional artwork](https://kjproulx.medium.com/dune-part-two-review-one-of-the-best-films-i-have-seen-in-years-7cba6b6390ee) is credited to Warner Bros. Pictures and Legendary. The [source image](https://miro.medium.com/v2/1%2AfwbN2rYPuBcGndTCVtUkDw.jpeg) was centre-cropped for the demonstration and exported at 1200 and 2400 pixels. No redistribution licence was verified. Check usage rights before publication. For a local override see [the stills guide](public/stills/README.md).

The original cinema research remains in [reports](reports/) and [research notes](research_notes/). Fonts are Big Shoulders Display and Atkinson Hyperlegible Next. ScreenScope is independent of IMAX and the cinemas listed.

## Screen finder

The [inventory](research_notes/screens.csv) feeds the finder directly. See the [evidence notes](research_notes/screen-finder.md) for sources, conflicts and excluded openings. The film selector contains curated references across IMAX 1.43:1 native (capped at 1.90:1 locally), IMAX 1.90:1, Scope and Flat formats, independent of current schedules.

The [ranking rules](src/lib/finder.ts) filter listed rooms by area and separate special experiences from large screens. For expanded IMAX, laser is preferred. Scope and Flat use the reported screen class. Within a matching group, sort by physical width only when all widths are available, then alphabetically by city and venue. A lone fallback is explicitly labelled. Multiple unmatched rooms remain unranked. Browse modes use alphabetical order. Seat geometry, sound, travel distance and live availability are outside this ranking.

Side-by-side comparisons scale screen silhouettes only from reported dimensions (dashed bars mark width-only entries; unverified heights are never estimated) and surface evidence badges (`Operator`, `Reported`, `Venue claim`, `Visitor report`, `Audio disputed`, `Unverified`). Seat preview links appear only for the surveyed Priya IMAX room. Selections sync to URL query parameters (`?place=&pick=&a=&b=#screens`). Location detection runs entirely in the browser using approximate city centres and never snaps outside 150 km.
