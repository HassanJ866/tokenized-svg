# Token benchmark

The benchmark counts tokens for every gallery scene, with repeated surfaces and simple geometry as additional checks. Editable TSVG is whitespace-compacted before counting. Packed TSVG counts include the whole packet. The browser comparison uses static output, and both TSVG counts include any motion utilities in the source.

The native baseline uses the same scene and shared definitions, with shortened generated resource IDs and minified numeric attributes. Automated Chromium tests compare its rendered pixels against the compact TSVG output.

## Gallery token counts

<!-- gallery-metrics:start -->
| Tokenizer | Editable TSVG tokens | Packed TSVG tokens | Minified SVG tokens | Packed savings overall | Packed savings per image |
|---|---:|---:|---:|---:|---:|
| `o200k_base` | 50,150 | 20,253 | 64,211 | 68.5% | 51.3–91.2% |
| `cl100k_base` | 49,452 | 20,253 | 63,033 | 67.9% | 50.7–91.0% |
<!-- gallery-metrics:end -->

The overall percentage divides the total packed tokens by the total minified SVG tokens and subtracts that share from 100%. The gallery shows per-image savings with `o200k_base`. Every packed example produces the same SVG bytes as its editable source. [Per-image counts](../examples/token-usage.json)

```sh
npm run benchmark
npm run -s benchmark -- --json
```

`npm run examples` refreshes the SVG exports, the token report, the homepage figure, and the benchmark figures in both READMEs. `npm run check:generated` verifies them.

## Model evaluation

The figures measure representation size for hand-authored scenes. To evaluate model generation, freeze 24 fresh briefs split between studio products and cinematic illustration. Compare generated editable TSVG and native SVG with the same model revision, briefs, retry budget, scoring rubric, and renderer. Report render success, blind visual ratings, and total tokens per accepted output, including prompts and retries. For a workflow that reuses packed scenes, measure the context and tool calls needed to unpack and edit one named object. Count failures in the success denominator.
