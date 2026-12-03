# Compatibility and release evidence

The compiler and CLI require Node.js 22.14 or newer. The test matrix covers the maintained Node 22, 24, and 26 lines. The browser playground serves a static build and compiles locally in a worker. Exported SVG is rendered by the viewer.

## 1.0.0-rc.1 verification

| Surface | Evidence |
|---|---|
| Windows packed install | Passed on Node 22.23.5, 24.23.0, and 26.14.0. Verified TypeScript, the package exports, manifest, executable shim, configuration, file output, and JSON errors. |
| Linux packed install | Passed on Ubuntu 24.04 under WSL with Node 24.23.0, using the same tarball. The compiler tests and artifact checks passed in a clean checkout copy. |
| macOS packed install | Runs in its own GitHub-hosted workflow. Check its result before publishing the npm package. |
| Chromium 159.0.8154.6 | Passed the playground workflow and raster-equivalence tests. |
| Firefox 159.0 and WebKit 27.2 | Passed the six-example output and rendering checks in Playwright. |
| Motion and Pages subpath | All three engines loaded the site under `/tailwind-svg/`, rendered all six showcase assets, preserved authored transforms in motion, and passed the reduced-motion and static export checks. |

The 17 compiler and CLI tests cover utility precedence, extension rules, native SVG compatibility, diagnostics, motion, reference and output limits, and atomic CLI writes. The runtime dependency audit reported zero advisories at verification. Review advisory results again before publishing.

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
