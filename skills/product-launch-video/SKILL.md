---
name: product-launch-video
description: "Produce a crisp 30-45 second product launch video for social feeds from real browser footage using Chrome CDP screencast capture and Remotion."
---

# Product launch video

Produce a short, crisp product launch video from real footage of a live web product.

## Standing standards

- Real product footage only; never use mock UI or invented numbers.
- Plain, minimal copy copied from the live site or README where possible. No hype, no defensive phrasing, no AI slop.
- Avoid slide-deck styling. Keep transitions sparse and short. Open immediately: frame 0 is the feed thumbnail, so the headline and live UI must appear at frame 0.
- Verify text readability at social-feed width (600 px). At 1920x1080, use captions at least 70 px and labels at least 30 px, and inspect scaled 600 px frames.
- Output spec: 30 to 45 seconds, 1920x1080, 30 fps, H.264, silent unless audio is requested, plus a poster PNG.

## 1. Study the live product first

- Read the repository README, landing page, and feature list; screenshot the live deployed site.
- Verify deployment parity (`git log origin/main..main`) and check whether a `LICENSE` file exists before calling the project open source.

## 2. Capture real footage (CDP screencast)

Use Bun and `playwright-core` in a local project scratch directory:

- Connect headless Chrome via CDP and call `Page.startScreencast` (JPEG quality 92, `maxWidth` and `maxHeight` set to `viewport * DPR` so frames capture at full retina resolution rather than CSS pixels).
- Record each frame with `metadata.timestamp`. Log eased pointer paths and named event marks on the same clock, because headless tabs do not render a cursor.
- Use viewport 1280x820 at DPR 2 so the captured window fits cleanly inside a 1920x1080 composition.
- Prove persistence on camera by closing and reopening the tab to the same URL and trimming any blank `about:blank` flash frames.
- For emulated or canvas-heavy apps, send raw scancodes for shifted characters and use `page.focus` when clicking a canvas would grab pointer lock.
- Measure every claimed timing or benchmark directly on camera from recorded marks and live output. Run benchmarks multiple times, note warm-ups, and disclose any cut.

## 3. Edit in Remotion

- Scaffold with `bunx create-video@latest --yes --blank --no-tailwind film`, remove `package-lock.json` and `node_modules`, and run `bun install`.
- Load clean sans and monospace fonts with `@remotion/fonts` and import recorded `take.json` metadata directly.
- Build one director component driven by absolute time rather than slide sequences:
  - one persistent browser frame (with chrome bar and URL) animating center, scale, and opacity across keyframes;
  - an inner camera (zoom plus page-coordinate focus point) for close-ups;
  - piecewise scene-time to footage-time maps, speeding up only waiting or typing while keeping claimed timings at 1x;
  - binary search over recorded frame timestamps into `<Img>`.
- Place single-line captions top-left aligned with the browser window edge, using the product's own accent color.

## 4. Inspect and render

- Render a draft, generate a contact sheet (`ffmpeg -vf fps=2,scale=320:-1,tile=6x6`), and inspect full-size frames at every transition plus 600 px feed-width previews. Fix any overlap, clipping, or white flash.
- Final render:

```bash
bunx remotion render <CompositionId> out/final.mp4 --concurrency=12 --crf=14 --x264-preset=slow
```

## Report

Return output file paths, scene timings, how every displayed number was measured, any edit cut that omits a slower run, and pre-post checks (unpushed commits, missing license, test IDs in URLs, leftover demo instances).
