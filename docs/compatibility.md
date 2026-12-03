# Compatibility and release evidence

The compiler and CLI require Node.js 22.14 or newer. Package checks cover Node 22, 24, and 26. The browser playground compiles editable TSVG and `TSVG1` packets locally in a worker. Exported SVG renders in the viewer.

## Current release candidate verification

| Surface | Evidence |
|---|---|
| Windows npm tarball | Passed on Node.js 22.23.5, 24.23.0, and 26.14.0. Checks cover `pack()` and `unpack()`, TypeScript imports, the manifest, CLI packing, file output, and JSON diagnostics. |
| Linux and macOS npm tarballs | Package installation checks run in GitHub Actions. [Linux package checks](../.github/workflows/checks.yml) · [macOS package checks](../.github/workflows/package-macos.yml) |
| Chromium 159.0.8154.6 | Passed the playground workflow and raster-equivalence tests. |
| Firefox 159.0 and WebKit 27.2 | Passed byte-for-byte export and pixel checks for all packed gallery examples in Playwright. |
| Motion and Pages subpath | Chromium, Firefox, and WebKit loaded the site under `/tailwind-svg/`, compiled all packed gallery examples, and rendered two distinct frames from each standalone animated SVG. The checks also cover additive transforms and reduced motion. |

The compiler and CLI tests cover packing, byte-identical SVG output, utility precedence, diagnostics, motion, resource limits, and atomic file writes. The gallery gate requires at least 50% packed token savings per image with both benchmark tokenizers. [Token benchmark](benchmark.md)

Playwright WebKit supplies an engine-level test for Safari-oriented behavior. Browser engines can differ in filter rasterization and font availability. The checks compare matching exports within each engine. For a renderer without motion support, use a [static SVG](motion.md).

## Reproduce the release checks

```sh
npm ci
npm test
npm run build
npm run check:generated
npm run benchmark
npm run test:package
npx playwright install --only-shell chromium firefox webkit
npm run test:browser
npm run test:renderers
```
