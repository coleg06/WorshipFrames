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

## Version 0.3 catalog

`LOOKS`, `PALETTES`, and `FINISHES` contain 120 Looks, 60 palettes, and 10
Finishes. `CURATED_PRESETS` provides 48 CC0 Sunday Theme Recipes in seven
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
