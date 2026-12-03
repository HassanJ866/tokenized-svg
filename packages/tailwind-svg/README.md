# Tailwind-SVG

A utility-first compiler for editable vector graphics. Write compact material, light, texture, and motion utilities. Export standalone SVG that runs in the browser's native renderer.

```sh
npm install tailwind-svg
npx tailwind-svg design.tsvg -o design.svg
```

```js
import { compile } from 'tailwind-svg';

const svg = compile('<svg class="canvas-220x180"><circle id="coin" u="dot-110,90,56 gold soft"/></svg>', {
  strict: true,
});
```

Use `compileDetailed()` for structured diagnostics, `tailwind-svg/manifest` for the utility vocabulary, or `--static` for an SVG without motion. Requires Node.js 22.14 or later for the installed compiler and CLI.

[Documentation and examples](https://github.com/HassanJ866/tailwind-svg) · [MIT license](LICENSE)
