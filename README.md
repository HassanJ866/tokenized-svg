# Tokenized SVG

![Tokenized SVG tropical artwork with a golden sun, checkerboard, and pink flower](public/art/social.png)

Tokenized SVG packs SVG markup into text that uses fewer language-model tokens. A `.tokensvg` file renders back to standalone SVG.

<a href="https://hassanj866.github.io/tokenized-svg/playground/"><img src="docs/images/playground-button.svg" alt="Open playground" width="188" height="46"></a>

[Install](#install) · [API and CLI](docs/reference.md) · [Token benchmark](docs/benchmark.md) · [Gallery](#gallery)

## Install

Build and pack a local tarball with Node.js 24.

```sh
git clone https://github.com/HassanJ866/tokenized-svg.git
cd tokenized-svg
npm ci
npm pack --workspace tokenized-svg
```

From a project directory next to the checkout, install the tarball.

```sh
npm install ../tokenized-svg/tokenized-svg-1.0.0-rc.1.tgz
```

## Pack and export

```sh
npx tokenized-svg --pack drawing.svg -o drawing.tokensvg
npx tokenized-svg drawing.tokensvg -o drawing.svg
```

```js
import { compile, pack } from 'tokenized-svg';

const packet = pack('<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20"/></svg>');
const svg = compile(packet);
```

In the playground, paste SVG markup to pack it and preview the image. Select **Edit SVG** to update the preview as you type, then **Apply & repack** to see the packed words. [Supported SVG markup](docs/design.md#static-svg-scope)

## How it works

Across 35 gallery scenes, direct packing used 22,960 `o200k_base` tokens versus 64,211 for minified SVG, a 64.2% reduction. The codec maps 15-bit chunks of compressed data to words from a fixed alphabet.

[See how an SVG becomes words](docs/design.md#tokenized-packets) · [Benchmark results](docs/benchmark.md)

## Gallery

[Browse the artwork](https://hassanj866.github.io/tokenized-svg/playground/#examples) or open the [Tropic Press packet](examples/tropic-press.tokensvg). Use `--static` to export the still version of an animated example.

### Happy Art Tropical

[![Tropic Press and Citrus Parade, followed by Sunbeat Radio, Market Toucan, and Pool Club](docs/images/happy-art-tropical.png)](https://hassanj866.github.io/tokenized-svg/playground/#examples)

[Play Tropic Press](https://hassanj866.github.io/tokenized-svg/playground/?example=tropic-press) · [Play Citrus Parade](https://hassanj866.github.io/tokenized-svg/playground/?example=citrus-parade)

### Light & materials

[![Spectral Valley and Arc Studio Headphones, followed by Deep Signal, Prism No. 7, and Material Studies](docs/images/light-and-materials.png)](https://hassanj866.github.io/tokenized-svg/playground/#examples)

[Play Spectral Valley](https://hassanj866.github.io/tokenized-svg/playground/?example=spectral) · [Play Arc Studio Headphones](https://hassanj866.github.io/tokenized-svg/playground/?example=arc)

### Five more styles

[![Orbit Relay, Night Service, Marsh Heron, The Glasshouse, and Paper Fox](docs/images/example-styles.png)](https://hassanj866.github.io/tokenized-svg/playground/#examples)

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
