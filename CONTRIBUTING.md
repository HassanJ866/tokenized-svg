# Contributing

Set up the workspace with Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
npm run dev
```

The publishable package lives in `packages/tailwind-svg`. The website opens at `/` and the editor at `/playground/` on the local Vite server. Add or change utilities in the compiler registry and regenerate artifacts.

```sh
npm run reference
npm run examples
npx playwright install chromium firefox webkit
npm run showcase
npm run check:generated
npm run benchmark
npm run test:package
npm run test:browser
npm run test:renderers
```

Keep source fixtures small and name the SVG objects your example needs to edit. Add new examples to `examples/catalog.mjs` and run `npm run examples` to refresh standalone SVGs, per-image counts, and the published totals. Use `npm run reference` to regenerate the catalog and manifest after utility or format changes. Add focused regressions for new utility slots, argument parsing, or visible filter behavior.

After updating a Light & materials example, run `node scripts/gallery-thumbnails.mjs` with Playwright Chromium installed to refresh the gallery thumbnails from the standalone SVGs.

Record new changes in the [First release changelog](CHANGELOG.md#first-release).

## Maintainer release steps

1. Verify the repository owner against the package metadata. Push the repository to GitHub with `main` as the default branch.
2. Select **Settings → Pages → Source → GitHub Actions**. Rerun the first workflow or push to `main` to deploy after the browser, Linux, and Windows checks. The Actions summary links to the deployment.
3. Use `npm pack --workspace tailwind-svg` and test the tarball before publishing. The authorized npm owner bootstraps the package on the registry and sets the trusted publisher to the GitHub repository, `npm-publish.yml`, and the `npm` environment. A first prerelease belongs on the `next` tag.
4. When publishing to npm, update the workspace version, lockfile, and changelog on `main`. Check the package jobs, including the separate macOS workflow, then dispatch the npm workflow for the matching version. It tests and publishes the packed artifact using OIDC. Check the registry metadata and test a clean install after publication.

The Pages job and npm workflow use different GitHub environments. Keep credentials outside the repository.
