# Contributing

Set up the workspace with Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
npm run dev
```

The publishable package lives in `packages/tailwind-svg`. The root contains the Vite entry point, playground, examples, validation, and documentation. Add or change utilities in the compiler registry and regenerate artifacts.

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

Keep source fixtures small and name the SVG objects your example needs to edit. Add focused regressions for new utility slots, argument parsing, or visible filter behavior. Update the published token table when benchmark scenes change.

## Maintainer release steps

1. Verify the repository owner against the package metadata. Push the repository to GitHub with `main` as the default branch.
2. Select **Settings → Pages → Source → GitHub Actions**. Rerun the first workflow or push to `main` to deploy after the browser, Linux, and Windows checks. The Actions summary links to the deployment.
3. Use `npm pack --workspace tailwind-svg` and test the tarball before publishing. The authorized npm owner bootstraps the package on the registry and sets the trusted publisher to the GitHub repository, `npm-publish.yml`, and the `npm` environment. A first prerelease belongs on the `next` tag.
4. For subsequent releases, update the workspace version, lockfile, and changelog on `main`. Check the package jobs, including the separate macOS workflow, then dispatch the npm workflow for the matching version. It tests and publishes the packed artifact using OIDC. Check the registry metadata and test a clean install after publication.

The Pages job and npm workflow use different GitHub environments. Keep credentials outside the repository.
