# Tailwind-SVG

**Utility-first SVG for materials, light, texture, and motion.**

Tailwind-SVG compiles compact XML into standalone SVG. It generates and shares gradients, filters, patterns, masks, and motion styles while keeping your object IDs and group hierarchy editable.

[Playground on GitHub Pages](https://hassanj866.github.io/tailwind-svg/) · [Utility catalog](docs/utility-catalog.md) · [Compiler and extension guide](docs/reference.md) · [Benchmarks](docs/benchmark.md)

![Prism No. 7 perfume, Arc Studio headphones, and six material swatches](docs/images/studio.png)

## Install

Use Node.js 22.14 or newer. The first release candidate is available from the workspace as a packed tarball. For registry releases, install by name.

```sh
npm install tailwind-svg
npx tailwind-svg design.tsvg -o design.svg
```

To try the candidate from a clone, run `npm ci` and `npm pack --workspace tailwind-svg`. Install the resulting `tailwind-svg-1.0.0-rc.1.tgz` in your consumer project.

Save this as `design.tsvg`.

```xml
<svg class="canvas-220x180">
  <circle id="coin" u="dot-110,90,56 gold tl soft a-float ms-1800"/>
</svg>
```

Generate a still image with `npx tailwind-svg design.tsvg --static -o design.svg`. The output opens in a native SVG viewer. Source files also support long-form utilities such as `class="center r-56 material-gold shadow-soft"`.

### JavaScript and TypeScript

```ts
import { compile, compileDetailed } from 'tailwind-svg';
import { utilityManifest } from 'tailwind-svg/manifest';

const source = '<svg class="canvas-128"><circle id="coin" u="dot-64,64,40 gold soft"/></svg>';
const svg = compile(source, { strict: true });
const result = compileDetailed(source, { strict: true, motion: 'static' });
console.log(utilityManifest.schemaVersion, result.ok, svg.length);
```

### TSVG and its SVG output

**Compact TSVG**

```xml
<svg class="canvas-220x180">
  <circle id="coin" u="dot-110,90,56 f-[#da8]"/>
</svg>
```

**Compiled SVG**

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="180" viewBox="0 0 220 180">
  <circle id="coin" cx="110" cy="90" r="56" fill="#da8"/>
</svg>
```

## Examples

| Scene | TSVG source | Standalone SVG |
|---|---|---|
| Prism No. 7 | [View source](examples/prism.tsvg) | [Glass and reflections](examples/prism.svg) |
| Arc Studio headphones | [View source](examples/arc.tsvg) | [Anodized metal, rubber, and marble](examples/arc.svg) |
| Material studies | [View source](examples/materials.tsvg) | [Opal, enamel, metal, marble, rubber, and satin](examples/materials.svg) |
| Deep Signal | [View source](examples/deep-signal.tsvg) | [Translucent jellyfish](examples/deep-signal.svg) |
| Spectral Valley | [View source](examples/spectral.tsvg) | [Layered atmosphere](examples/spectral.svg) |
| Ink and Ember | [View source](examples/koi.tsvg) | [Koi on textured paper](examples/koi.svg) |

![Deep Signal jellyfish, Spectral Valley landscape, and Ink and Ember koi](docs/images/cinematic.png)

## Token efficiency

Across the six showcase scenes, TSVG uses **61.2–61.7% fewer source tokens** than equivalent minified native SVG. Chromium compares the rendered images pixel for pixel. [Methodology and per-scene results](docs/benchmark.md)

## Project and support

- [Utility reference and trusted extensions](docs/reference.md)
- [Motion, static exports, and reduced motion](docs/motion.md)
- [AI prompting and machine-readable vocabulary](docs/ai.md)
- [Compiler architecture and native SVG scope](docs/design.md)
- [Compatibility and release evidence](docs/compatibility.md)
- [Development and release workflow](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md) and [security reporting](SECURITY.md)

[MIT license](LICENSE)
