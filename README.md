# Tokenized SVG

Pack a standard SVG into words that use fewer language-model tokens. Save the packet as a `.tokensvg` file and export standalone SVG when you need to render it.

[Open the playground](https://hassanj866.github.io/tokenized-svg/playground/) · [API and CLI](docs/reference.md) · [Token benchmark](docs/benchmark.md)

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

The playground opens standard SVG and `.tokensvg` files. Use **Show SVG** to view the rendered markup or **Edit SVG** and **Apply & repack** to change the artwork and generate a fresh packet. **Test swap** and **Test removal** preview an edited copy, including partial artwork when the decoder can recover the bytes before the edit. **Show original** returns to the working SVG. You can copy either view, paste packed words into the editor, and export standalone SVG.

## How it works

The codec compresses supported SVG markup and writes the result as 15-bit words. Each word, including its leading space, uses one token in both o200k_base and cl100k_base. The 35-scene benchmark used 64.2% fewer o200k_base tokens when packing minified SVG directly.

[See how an SVG becomes words](docs/design.md#tokenized-packets) · [Benchmark results](docs/benchmark.md)

## Gallery

[Browse the artwork](https://hassanj866.github.io/tokenized-svg/playground/#examples) or open the [Tropic Press packet](examples/tropic-press.tokensvg). Gallery scenes are stored as packets and rendered to SVG for the site build. Motion in bundled scenes can be included in the exported SVG or suppressed with `--static`.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
