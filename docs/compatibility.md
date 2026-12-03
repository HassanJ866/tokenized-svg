# Compatibility and verification

The package requires Node.js 22.14 or newer. The playground packs and renders locally in a web worker. SVG exports use a native SVG renderer.

The release checks install the tarball in a fresh project, exercise SVG import, editing, repacking, live packet trials, and export in Chromium, compare gallery output in Chromium, Firefox, and WebKit, and verify benchmark data. CI includes Windows, Linux, and macOS package checks.

```sh
npm ci
npm test
npm run build
npm run check:generated
npm run test:package
npx playwright install --only-shell chromium firefox webkit
npm run test:browser
npm run test:renderers
```
