# Tokenized SVG

Pack supported standard SVG into `TOKENSVG1` text and render packed files as standalone SVG.

```js
import { compile, pack } from 'tokenized-svg';

const packet = pack('<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20"/></svg>');
const svg = compile(packet);
```

```sh
npx tokenized-svg --pack input.svg -o drawing.tokensvg
npx tokenized-svg drawing.tokensvg -o output.svg
```

[Installation and documentation](https://github.com/HassanJ866/tokenized-svg#install) · [Token benchmark](https://github.com/HassanJ866/tokenized-svg/blob/main/docs/benchmark.md) · [MIT license](LICENSE)
