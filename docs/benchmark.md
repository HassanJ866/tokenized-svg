# Token benchmark

The 35 gallery scenes are rendered to equivalent static, minified SVG, then each SVG is packed directly with `pack()`. Counts include the entire packet. The reduction divides the total packet tokens by the total minified SVG tokens.

<!-- gallery-metrics:start -->
| Tokenizer | Minified SVG | SVG packed directly | Fewer tokens |
| --- | ---: | ---: | ---: |
| o200k_base | 64,211 | 22,960 | 64.2% |
| cl100k_base | 63,033 | 22,925 | 63.6% |
<!-- gallery-metrics:end -->

Gallery cards report the size of the **saved gallery packet** against the same minified SVG. These packets also preserve the bundled scenes' motion information, so their counts differ from direct SVG imports. See [per-image gallery counts](../examples/token-usage.json).

```sh
npm run benchmark
npm run -s benchmark -- --json
npm run check:generated
```

The figures measure token counts for these files. Browser checks compare the rendered pixels of the directly packed SVGs and the static gallery renders.
