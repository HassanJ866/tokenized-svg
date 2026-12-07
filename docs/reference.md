# API and CLI reference

| API | Behavior |
| --- | --- |
| `pack(svg)` | Validates and packs supported standard SVG into a `TOKENSVG1` text packet. |
| `compile(packet, options?)` | Renders a `TOKENSVG1` packet as standalone SVG. |
| `compileDetailed(packet, options?)` | Returns `{ ok: true, svg, diagnostics: [] }` or `{ ok: false, diagnostics }`. |
| `isPacked(text)` | Recognizes the packet header. Rendering checks packet contents. |

The file extension is `.tokensvg`. Older packet headers are rejected. The compiler preserves SVG classes, IDs, groups, text spacing, and local references. XML serialization and optimization can change the input byte representation. See [supported SVG](design.md#static-svg-scope).

```sh
npx tokenized-svg --pack input.svg -o drawing.tokensvg
npx tokenized-svg drawing.tokensvg -o output.svg
```

The CLI supports stdin and stdout with `-`, file output with `-o`, and JSON errors with `--diagnostics=json`. Use `--no-optimize` to skip optimization or `--static` to render the still pose of an animated bundled scene. Existing render options, including the definition ID prefix, apply to bundled scenes.
