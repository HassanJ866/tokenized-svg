# Token benchmark

The benchmark counts tokens for the six showcase scenes, with repeated surfaces and simple geometry as additional checks. TSVG source is whitespace-compacted before counting. The browser comparison uses static output for both formats. The TSVG count includes any motion utilities present in the authored source.

The native baseline uses the same scene and shared definitions, with shortened generated resource IDs and minified numeric attributes. Automated Chromium tests compare its rendered pixels against the compact TSVG output.

| Scene | cl100k TSVG / native SVG | o200k TSVG / native SVG |
|---|---:|---:|
| Prism No. 7 | 1,675 / 4,373 | 1,681 / 4,461 |
| Arc Studio headphones | 1,276 / 6,801 | 1,268 / 6,920 |
| Material studies | 641 / 3,775 | 640 / 3,854 |
| Deep Signal | 2,183 / 2,832 | 2,223 / 2,895 |
| Spectral Valley | 598 / 1,849 | 599 / 1,885 |
| Ink and Ember | 2,875 / 4,206 | 2,886 / 4,270 |
| **Six showcase scenes** | **9,248 / 23,836** | **9,297 / 24,285** |
| Repeated surfaces | 202 / 684 | 211 / 702 |
| Basic geometry check | 29 / 57 | 28 / 58 |

TSVG uses **61.2% fewer tokens** with `cl100k_base` and **61.7% fewer** with `o200k_base` across the six showcase scenes.

```sh
npm run benchmark
npm run -s benchmark -- --json
```

## Model evaluation

The figures measure representation size for hand-authored scenes. To evaluate model generation, freeze 24 fresh briefs split between studio products and cinematic illustration. Run both formats using the same model revision, briefs, retry budget, scoring rubric, and rendering environment. Report render success, blind visual ratings, and total tokens per accepted output, including prompts and retries. Include an edit that changes one named object and compare the other IDs and element attributes. Count failures in the success denominator.
