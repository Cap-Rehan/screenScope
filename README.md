# ScreenScope

A short interactive guide to IMAX framing, cinema seats and local screens.

- **Compare frames** at 2.39, 1.90 and 1.43 using centre crops of the same illustration. The area changes assume a fixed width and do not describe the actual Dune release.
- **Try a seat** in the [Priya IMAX reconstruction](research_notes/priya-imax.md). The 21 × 11 m screen and booking layout come from references. Room depth, slope, screen curvature and eye positions are estimates. The chart includes 314 numbered seats and two accessible positions. Only the numbered seats are simulated.
- **Find a screen** in Delhi, Noida or Gurugram. The curated links lead to IMAX venue pages. Replay resets the frame and seat while keeping the selected area.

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
