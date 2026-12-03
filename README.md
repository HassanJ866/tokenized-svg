# Tailwind-SVG

![Tailwind-SVG tropical artwork with a golden sun, checkerboard, and pink flower](docs/images/tropical-banner.png)

**Utility-first SVG for materials, light, texture, and motion.**

Write editable graphics with SVG utilities. Tailwind-SVG generates and shares gradients, filters, patterns, masks, and motion styles while preserving IDs and groups. Pack the source into `TSVG1` for fewer tokens when sharing it.

<a href="https://hassanj866.github.io/tailwind-svg/playground/"><img src="docs/images/playground-button.svg" alt="Open playground" width="188" height="46"></a>

[Website](https://hassanj866.github.io/tailwind-svg/) · [Install](#install) · [Before and after](#before-and-after) · [SVG gallery](#svg-gallery) · [Utility catalog](docs/utility-catalog.md)

## Install

Use Node.js 22.14 or newer. Build the release-candidate tarball from this repository.

```sh
git clone https://github.com/HassanJ866/tailwind-svg.git
cd tailwind-svg
npm ci
npm pack --workspace tailwind-svg
```

From an application directory next to the clone, install the resulting package.

```sh
npm install ../tailwind-svg/tailwind-svg-1.0.0-rc.1.tgz
```

## Before and after

### Editable TSVG

Save this gold medallion as `design.tsvg`. `dot-110,90,56` sets its center and radius. `gold` supplies the metallic fill, and `soft` adds a drop shadow.

<!-- medallion-source:start -->
```xml
<svg class="canvas-220x180">
  <circle id="medallion" u="dot-110,90,56 gold soft"/>
</svg>
```
<!-- medallion-source:end -->

### Compiled SVG

```sh
npx tailwind-svg design.tsvg -o design.svg
```

The compiler sets `cx`, `cy`, and `r` on the same circle. It writes the gold gradient and shadow filter into `<defs>` and connects them through `fill` and `filter`. The result opens directly in a browser or SVG viewer.

<a href="examples/medallion.svg"><img src="examples/medallion.svg" alt="Gold medallion rendered from the compiled SVG" width="176" height="144"></a>

<details>
<summary>View the complete compiled SVG</summary>

<!-- medallion-svg:start -->
```xml
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="180" viewBox="0 0 220 180">
  <defs>
    <linearGradient id="tsvg-bsyda1" x1="0%" x2="100%" y1="0%" y2="100%">
      <stop offset="0" stop-color="#58300f"/>
      <stop offset="0.12" stop-color="#a76823"/>
      <stop offset="0.28" stop-color="#f2ce76"/>
      <stop offset="0.38" stop-color="#fff0b0"/>
      <stop offset="0.49" stop-color="#c48932"/>
      <stop offset="0.57" stop-color="#8a4716"/>
      <stop offset="0.76" stop-color="#ebbc60"/>
      <stop offset="0.89" stop-color="#be8131"/>
      <stop offset="1" stop-color="#633312"/>
    </linearGradient>
    <filter id="tsvg-4c4267" width="270%" height="270%" x="-85%" y="-85%" color-interpolation-filters="sRGB">
      <feDropShadow dx="6" dy="11" flood-color="#080912" flood-opacity="0.36" in="SourceGraphic" stdDeviation="6"/>
    </filter>
  </defs>
  <circle id="medallion" cx="110" cy="90" r="56" fill="url(#tsvg-bsyda1)" filter="url(#tsvg-4c4267)"/>
</svg>
```
<!-- medallion-svg:end -->

</details>

### What packing looks like

A packed file starts with `TSVG1` and contains the compressed instructions for the scene. The words are encoding symbols. `unpack()` restores editable markup with the same IDs and groups, and `compile()` accepts the packet directly to produce the same SVG bytes.

<!-- medallion-packet:start -->
```text
TSVG1 computer ACT evident Singleton Umb Character kissing Kosten Dialog AST apolog flesh forall RTWF Gobierno bg curry Hp Race rake Deze bounding Avenue Simon Pag TRUE confuse president hect fled Adopt
```

| Scene · `o200k_base` | Editable TSVG | Packed TSVG | Minified SVG |
| --- | ---: | ---: | ---: |
| Gold medallion | 34 | 34 | 322 |
| [Tropic Press](examples/tropic-press.tsvg) | 1,911 | 703 | 2,054 |
<!-- medallion-packet:end -->

The packet has a small fixed cost. Tropic Press saves more tokens because its geometry and styles contain more repeated markup. The medallion counts use the source as shown and the minified compiler output. Tropic Press uses the gallery benchmark. [Benchmark method and per-image counts](docs/benchmark.md)

[![Editable TSVG compiles into standalone SVG and packs into TSVG1. The packet can be unpacked to edit it or compiled directly.](docs/images/packing-flow.svg)](docs/images/packing-flow.tsvg)

[Editable TSVG source for the diagram](docs/images/packing-flow.tsvg)

```sh
npx tailwind-svg design.tsvg --pack -o design.packed.tsvg
npx tailwind-svg design.packed.tsvg --unpack -o design.editable.tsvg
npx tailwind-svg design.packed.tsvg -o design.svg
```

The playground has **Pack** and **Unpack** controls for the same workflow. For animated designs, add `--static` to export the still version. [Motion and static exports](docs/motion.md)

## SVG gallery

### Happy Art Tropical

[![Tropic Press and Citrus Parade, followed by Sunbeat Radio, Market Toucan, and Pool Club](docs/images/happy-art-tropical.png)](https://hassanj866.github.io/tailwind-svg/playground/#examples)

[Play Tropic Press](https://hassanj866.github.io/tailwind-svg/playground/?example=tropic-press) · [Play Citrus Parade](https://hassanj866.github.io/tailwind-svg/playground/?example=citrus-parade)

### Light & materials

[![Spectral Valley and Arc Studio Headphones, followed by Deep Signal, Prism No. 7, and Material Studies](docs/images/light-and-materials.png)](https://hassanj866.github.io/tailwind-svg/playground/#examples)

[Play Spectral Valley](https://hassanj866.github.io/tailwind-svg/playground/?example=spectral) · [Play Arc Studio Headphones](https://hassanj866.github.io/tailwind-svg/playground/?example=arc)

### Five more styles

[![Orbit Relay, Night Service, Marsh Heron, The Glasshouse, and Paper Fox](docs/images/example-styles.png)](https://hassanj866.github.io/tailwind-svg/playground/#examples)

| Style | Editable TSVG | Standalone SVG |
| --- | --- | --- |
| Happy Art Tropical | [Tropic Press](examples/tropic-press.tsvg) | [Pop-art print](examples/tropic-press.svg) |
| Light & materials | [Spectral Valley](examples/spectral.tsvg) | [Grain and glow](examples/spectral.svg) |
| Swiss modernist | [Orbit Relay](examples/orbit-relay.tsvg) | [Orbital poster](examples/orbit-relay.svg) |
| Pixel art | [Night Service](examples/night-service.tsvg) | [Ramen shop](examples/night-service.svg) |
| Woodblock | [Marsh Heron](examples/marsh-heron.tsvg) | [Indigo print](examples/marsh-heron.svg) |
| Isometric | [The Glasshouse](examples/glasshouse.tsvg) | [Greenhouse](examples/glasshouse.svg) |
| Paper cut | [Paper Fox](examples/paper-fox.tsvg) | [Layered collage](examples/paper-fox.svg) |

## Use from JavaScript or TypeScript

```ts
import { compile, compileDetailed, pack, unpack } from 'tailwind-svg';
import { utilityManifest } from 'tailwind-svg/manifest';

const source = '<svg class="canvas-128"><circle id="coin" u="dot-64,64,40 gold soft"/></svg>';
const packet = pack(source);
const svg = compile(packet, { strict: true });
const editable = unpack(packet);
const result = compileDetailed(editable, { strict: true });
console.log(utilityManifest.packed.marker, result.ok && result.svg === svg);
```

## Token efficiency

<!-- gallery-metrics:start -->
Across all 35 gallery examples, packed TSVG uses **68.5% fewer tokens overall** and **51.3–91.2% fewer per image** than equivalent minified SVG with `o200k_base`. [Benchmark and verification](docs/benchmark.md)
<!-- gallery-metrics:end -->

Every gallery example produces a byte-identical SVG from its editable and packed sources. [Per-image token counts](examples/token-usage.json)

## Project and support

- [Utility reference and trusted extensions](docs/reference.md)
- [Motion, static exports, and reduced motion](docs/motion.md)
- [AI prompting and machine-readable vocabulary](docs/ai.md)
- [Compiler architecture and native SVG scope](docs/design.md)
- [Compatibility and release evidence](docs/compatibility.md)
- [Development and release workflow](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md) and [security reporting](SECURITY.md)

[MIT license](LICENSE)
