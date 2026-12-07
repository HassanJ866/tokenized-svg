# Implementation notes

The Node package and browser worker share a namespace-aware XML parser, SVG graph validation, and the same output serializer. Native imports preserve ordinary SVG classes. The private utility renderer maintains the shipped artwork and generates scoped motion styles for its SVG exports.

## Static SVG scope

The compiler accepts ordinary static SVG shapes, text, definitions, internal `href` and `xlink:href` references, embedded base64 PNG/JPEG/GIF/WebP images, and an allowlist of presentation attributes and equivalent inline CSS declarations. It rejects active elements, animation tags, stylesheets, foreign namespaces, event handlers, remote references, processing instructions, and DTDs. Author IDs must be unique.

Input is capped at 1,048,576 UTF-16 code units, 20,000 elements, and 128 levels. CLI reads are capped at 4 MiB of UTF-8 bytes. A document can generate up to 512 distinct definitions and 16,384 definition nodes. Filters are limited to 96 primitives per graph and 8,192 in the document. The compiler checks local reference cycles, limits combined nesting and reference depth to 256, and caps expanded traversal at 250,000 elements. The output cap is 4,194,304 UTF-16 code units.

## Tokenized packets

![Diagram showing how standard SVG is compressed into words and rendered back as SVG](images/svg-to-words.svg)

[Download the diagram as a tokenized SVG packet](images/svg-to-words.tokensvg).

`pack()` serializes validated SVG using a shared dictionary and selects the smallest of three lossless compression encodings. Each space-prefixed word in the fixed 32,768-word alphabet is one token in `cl100k_base` and `o200k_base`. The `TOKENSVG1` header identifies the packet format. [Tokenizer definitions](https://github.com/openai/tiktoken/blob/main/tiktoken_ext/openai_public.py)

To inspect or edit the artwork, render the packet back to SVG.

The packet stores the compression mode, expected decoded size, checksum, and a flag for bundled scenes. The reader bounds the decoded length and verifies the checksum before parsing. The gallery previews are standard SVG generated from the saved packets during the build.

Browser raster output can vary with filters, fonts, and motion support. Verification compares rendered images within each browser engine.
