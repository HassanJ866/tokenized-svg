# Contributing

Use Node.js 24.

```sh
npm ci
npm test
npm run dev
```

The development server serves the gallery at `/` and the editor at `/playground/`. The npm package lives in `packages/tokenized-svg`.

## Checks

```sh
npm run build
npm run check:generated
npm run test:package
npx playwright install --only-shell chromium firefox webkit
npm run test:browser
npm run test:renderers
```

Add gallery packets to `examples/` and list them in `examples/catalog.mjs`. Run `npm run examples` to update the benchmark data. Run `npm run showcase` to rebuild the README gallery panels, or `node scripts/gallery-thumbnails.mjs` to rebuild the Light & materials thumbnails.

## Releases

GitHub Actions deploys Pages from `main` after the package and browser checks pass. To publish an npm release, update the version and lockfile, verify the tarball with `npm run test:package`, then run the Publish npm package workflow for that version. The workflow uses npm trusted publishing.
