# Implementation notes

The compiler parses XML once, resolves each element's utility slots, and writes native attributes and definition references. A content-keyed registry shares generated gradients, filters, patterns, clips, and masks. IDs derive from definition content. Collisions with author IDs are resolved deterministically. Seeded turbulence produces a stable filter program for each input. A separate motion stage emits scoped CSS from validated parameters. The npm package and playground worker use the same compiler.

## Dependency decisions

| Technology | Decision |
|---|---|
| Saxes (ISC) | Reuse a strict, namespace-aware XML parser in Node and the browser. The compiler supplies a small SVG tree and the static SVG validation policy. [Saxes documentation](https://github.com/lddubeau/saxes) |
| SVGO (MIT) | Reuse color minification and attribute ordering, alongside compiler-owned definition deduplication and compact serialization. The selected passes preserve shapes, groups, semantic IDs, titles, dimensions, and viewBoxes. The full default preset includes ID cleanup and structural changes. [SVGO default preset](https://svgo.dev/docs/preset-default/) |
| fflate (MIT) | Reuse synchronous DEFLATE and streaming inflation for packed TSVG in Node and browsers. [fflate documentation](https://github.com/101arrowz/fflate) |
| SVG.js and svgdom (MIT) | Evaluated the DOM manipulation and headless DOM packages. Direct XML expansion covers the required operations without adding a DOM layer. [SVG.js](https://svgjs.dev/docs/3.2/getting-started/) · [svgdom](https://github.com/svgdotjs/svgdom) |
| Tailwind CSS and UnoCSS | Borrow arbitrary-value notation, dynamic rules, presets, and shortcuts. SVG paint servers and filter graphs can then be emitted directly from the resolved rules. [Tailwind CSS custom styles](https://tailwindcss.com/docs/adding-custom-styles) · [UnoCSS configuration](https://unocss.dev/config/) |
| SVG filter and pattern examples | Compared reusable pattern tiles and native filter graphs. Implemented original palette stops and small procedural recipes built on the standard primitives. [W3C filter primitives](https://www.w3.org/Graphics/SVG/1.1/filters.html) · [SVG Filters Lab](https://github.com/MelodicBloom/svg-filter-lab) · [Hero Patterns](https://github.com/sschoger/hero-patterns) |
| TypeScript and Vite | Ship typed ESM. Bundle the playground without a client framework and run the compiler in a web worker. SVG exports require only a native SVG renderer. [Vite production build](https://vite.dev/guide/build.html) |

## Static SVG scope

The compiler accepts ordinary static SVG shapes, text, definitions, internal `href` and `xlink:href` references, embedded base64 PNG/JPEG/GIF/WebP images, and an allowlist of presentation attributes and equivalent inline CSS declarations. It rejects active elements, animation tags, stylesheets, foreign namespaces, event handlers, remote references, processing instructions, and DTDs. Author IDs must be unique.

Input is capped at 1,048,576 UTF-16 code units, 20,000 elements, and 128 levels. CLI reads are capped at 4 MiB of UTF-8 bytes. A document can generate up to 512 distinct definitions and 16,384 definition nodes. Filters are limited to 96 primitives per graph and 8,192 in the document. The compiler checks local reference cycles, limits combined nesting and reference depth to 256, and caps expanded traversal at 250,000 elements. The output cap is 4,194,304 UTF-16 code units.

The browser playground displays the output through an image element. Rendering cost depends on the native SVG filter region, image dimensions, and the chosen renderer. Use an isolated rendering context with resource limits for large untrusted workloads. The allowlist defines the supported source subset. Generated animation styles belong in exported SVG, while the named utilities belong in source TSVG.

The same input and options produce the same output bytes in Node and the bundled browser compiler. Raster output can vary with the browser engine, font availability, and filter support. The release checks compare images within each browser engine. The visual presets approximate studio lighting and surface detail with SVG primitives. [Benchmark and methodology](benchmark.md)

## Packed TSVG

`pack()` serializes validated utility XML with a shared SVG dictionary and tries three lossless encodings. It emits the smallest payload as text using a fixed alphabet of 15-bit symbols. Each symbol is one token when separated by a space in `cl100k_base` and `o200k_base`. The alphabet is versioned by the `TSVG1` marker and generated from the pinned tokenizer vocabularies. [Tokenizer definitions](https://github.com/openai/tiktoken/blob/main/tiktoken_ext/openai_public.py)

The decoder checks the packet framing and declared size, inflates in bounded steps, and checks the resulting checksum before parsing SVG. The compiler then applies its ordinary SVG allowlist, graph budgets, utility resolution, and optimization to the decoded source. Exported images are standard SVG.
