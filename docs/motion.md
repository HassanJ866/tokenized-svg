# Gallery motion

Some gallery packets render animated SVG. Use **Motion → Still** in the playground, `compile(packet, { motion: 'static' })` in JavaScript, or `tokenized-svg drawing.tokensvg --static -o still.svg` in the CLI for a still export.

The playground follows your reduced-motion setting until you select a preview mode. Import accepts the [supported static SVG subset](design.md#static-svg-scope).
