# @worshipframes/engine

Deterministic WebGL2 procedural worship motion graphics engine, Loop Contract GLSL standard library, Crockford Base32 Frame Code codec, canonical Recipe JSON & Rights Receipt generators, LED/Projector Test Card renderer, and probed WebCodecs BT.709 H.264/PNG exporter.

## License

- Engine source code: **Apache-2.0** (see `LICENSE` and `NOTICE`).
- Beam Networks-authored preset parameter sets and curated palettes: **CC0-1.0**.
- Trademarks ("Worship Frames" and marks) are reserved by Beam Networks.

## Commands

```bash
npm run typecheck
npm run build
npm run test
npm run test:browser
```

## Version 0.6.4 and reproducibility

Ten mesh gradients now use the chosen stops without generating complementary
hues. Obsidian Prism Bevel and Chromatic Contour Drift use new relief patterns.
Nebula Cloud Drift, Twilight Cloud Sea and Sunlit Reef Drift have revised
lighting and palettes. Eight affected Sunday presets advance to revision 2.

### Version 0.6.3

Ocean Bioluminescence and Waterfall Silk Veil use updated water, lighting
and motion. The Living Water at Night and Waterfall Sanctuary presets
use revision 3 of their Looks.

Version 0.6.2 updated lighting, materials or terrain for thirteen Looks. Arena Haze Sweep
retains visible shafts throughout the haze range. Its Beam spread control
still sets their width at minimum haze.

The IDs, parameter ranges and WF1 representation are stable. A Frame Code restores the design
using the installed renderer. For pixel comparisons, retain the original
engine version, Recipe, frame index, dimensions, timing and graphics backend.
The strict Recipe reader checks the Look revision against the active catalog.
Keep the previous engine for reproducing older exports of changed Looks.

The browser suite renders all curated Looks with two unsigned seeds, restores
one from its Frame Code after seeking a whole loop, and compares the pixels.
It also compares Arena Haze Sweep against a decoded PNG from a fresh context.

For a small player, import `PreviewRenderer` from `@worshipframes/engine/preview`
and pass `{ lookup: { looks, palettes, finishes } }` to its constructor. Supply
the manifests used by the player, including the None finish if applicable.
This entry point uses the same render passes as Studio and has no runtime
dependency on the complete catalog, Frame Code codec or exporters.

## Texture overlays

Choose a material from `OVERLAYS` and set `design.grade.overlay = defaultOverlay(id)`.
The four byte controls are strength (`amount`), size (`scale`, neutral at 128),
edge bias (`edges`), and travel (`motion`). The design seed places the marks.
The camera and lyric limits act on the combined image. An overlay can be used
with any finish. Delete the field to return to a clean design. Zero strength
keeps the settings and uses the unmodified grade shader.

WF1 stores the optional overlay in extension 6 as five bytes in the order
`id, amount, scale, edges, motion`. Existing clean codes are unchanged.
Older players ignore this extension, so use engine 0.6.1 or newer for playback
and export of textured designs.

## Catalog

`LOOKS`, `PALETTES`, and `FINISHES` contain 336 Looks, 112 Palettes, and 10
Finishes. `CURATED_PRESETS` provides 116 CC0 Sunday Presets in seven
categories. Apply `structuredClone(preset.design)` to keep an editable copy;
the output screen, frame rate, and dimensions remain the caller's choice.
Catalog `tier` labels are advisory metadata. Every Look renders and exports
under Apache-2.0 without an account, payment check, or feature gate.

`DesignConfig.complexity` is an optional integer from 0 (minimal) to 255
(layered), with 128 as the balanced default. The corresponding shader uniform
is exactly 0.5 at 128. Spatial density, noise octaves, and secondary illumination
vary without changing periodic phase, integer winding, or output pixel guards.
WF1 codes omit the complexity TLV (tag 3) at 128, preserving existing codes;
legacy Recipes and codes load with complexity 128. New Recipe JSON records
`design.motion.complexity`.

Speed is an integer from 0 (freeze) to 255 (4× nominal). Speed 64 is 0.5×
and 128 is 1×. Winding and oscillator harmonics remain integers for exact loop closure.

MP4 export uses independently encoded intra samples with identical rate-control
initialization at each frame. This prevents the opening I-frame/trailing P-frame
reconstruction difference that can pop on quiet gradients. The requested bitrate
remains the encoder target rather than a guaranteed file size. All samples are
seekable; compression and encode throughput can differ from long-GOP video.

## Accelerated MP4 export

`exportFastMp4(options)` converts the graded framebuffer to limited-range BT.709
I420 on the GPU and pipelines readback through two pixel buffer objects (PBOs).
`exportMp4WithWorker(options, createWorker)` runs the same pipeline with
OffscreenCanvas inside a dedicated worker and forwards progress and cancellation.
Both return the usual MP4 Blob, Recipe JSON, Frame Code, and Rights Receipt.
File targets and test cards use `exportLoopMp4`.

Bundle a small worker entry that imports the package's worker subpath.

```ts
// export-worker.ts
import '@worshipframes/engine/export-worker';
```

```ts
import { exportMp4WithWorker } from '@worshipframes/engine';

const result = await exportMp4WithWorker(
  options,
  () => new Worker(new URL('./export-worker.ts', import.meta.url), { type: 'module' }),
);
```

The window pipeline handles unavailable worker capabilities. The GPU pipeline
uses synchronous planar readback when PBOs are unavailable and canvas frames
when GPU capture or buffer-backed I420 is unavailable. `exportRenderedMp4`
also accepts a caller-owned WebGL2 renderer and a rational frame rate, including
24/1 and 24000/1001, and returns the media Blob.

## Browser and seam verification

```bash
node scripts/check-boundary.mjs
npm run test:browser
node tests/seam-audit.mjs
npm pack --dry-run
```

Browser tests bundle current source in memory and require Google Chrome with
WebGL2, floating render targets, and WebCodecs H.264 encode/decode support.
`CHROME_BIN` can point to a compatible Chrome binary. Some Chromium builds
lack H.264 encoding support. The tests fail if a required codec is missing.

The full audit compiles every Look × Finish, checks multiple aspect ratios and
palettes, freezes, float values, circular motion, luminance swings, complexity
0/128/255, and real decoded MP4 motion/timing for every Look. Software rendering
can take tens of minutes. Independent raw-frame and decoded-MP4 workers run
in parallel and must report identical source SHA-256 and matching Look coverage.
The audit checks the entire catalog by default. To split the work into four
parts, run `node tests/seam-audit.mjs --shard 1/4` and repeat with `2/4`,
`3/4`, and `4/4`.
`WF_AUDIT_LOOKS=1,6` and `WF_AUDIT_MP4_ONLY=1` are optional diagnostic subsets.
