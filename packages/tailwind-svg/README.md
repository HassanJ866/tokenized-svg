# Tailwind-SVG

A utility-first compiler for editable vector graphics. Write material, light, texture, and motion utilities, pack the source for sharing, and export standalone SVG.

[Install the release-candidate tarball](https://github.com/HassanJ866/tailwind-svg#install), then compile an SVG from your project.

```sh
npx tailwind-svg design.tsvg -o design.svg
```

```js
import { compile } from 'tailwind-svg';

const svg = compile('<svg class="canvas-220x180"><circle id="coin" u="dot-110,90,56 gold soft"/></svg>', {
  strict: true,
});
```

Use `compileDetailed()` for structured diagnostics, `tailwind-svg/manifest` for the utility vocabulary, or `--static` for an SVG without motion. Requires Node.js 22.14 or later for the installed compiler and CLI.

Call `pack(source)` to create token-efficient `TSVG1` packets for sharing or passing to a tool that can unpack them. `compile(pack(source))` produces the same SVG as `compile(source)`, and `unpack()` restores editable markup. The CLI provides `--pack` and `--unpack`.

```sh
npx tailwind-svg design.tsvg --pack -o design.packed.tsvg
npx tailwind-svg design.packed.tsvg -o design.svg
```

<!-- gallery-metrics:start -->
Across all 35 gallery examples, packed TSVG uses **68.5% fewer tokens overall** and **51.3–91.2% fewer per image** than equivalent minified SVG with `o200k_base`. [Benchmark and verification](https://github.com/HassanJ866/tailwind-svg/blob/main/docs/benchmark.md)
<!-- gallery-metrics:end -->

[Documentation and examples](https://github.com/HassanJ866/tailwind-svg) · [MIT license](LICENSE)
