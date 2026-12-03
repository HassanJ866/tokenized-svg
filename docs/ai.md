# Passing SVG through tools

Pass supported native SVG to `pack()` to reduce the number of language-model tokens needed to carry a graphic as text. Store the resulting `TOKENSVG1` packet or pass it to `compile()` to render standalone SVG. If a model needs to inspect the shapes or change their markup, give it the SVG export. The words are data for the codec.

[API reference](reference.md) · [Token benchmark](benchmark.md)
