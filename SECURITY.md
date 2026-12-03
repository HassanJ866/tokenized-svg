# Security

Report a suspected vulnerability through [private vulnerability reporting](https://github.com/HassanJ866/tailwind-svg/security/advisories/new) on GitHub. Include the package version, a minimal affected input, and the observed behavior. Keep unpublished vulnerability details in the private report.

## Input and execution boundary

Treat editable TSVG, packed `TSVG1`, SVG markup, and model-generated content as untrusted. Packed input is checked for framing, decompressed size, and integrity. The decoded XML goes through the same static SVG allowlist, local-reference validation, and complexity budgets as editable source. A separately generated motion stylesheet contains only compiler-controlled selectors, timing values, and keyframes. CLI configuration and plugin callbacks execute as ordinary JavaScript and must come from a trusted source.

Use an isolated, resource-limited image renderer for externally supplied images. The compiler budgets the SVG structure and generated filters. Renderers allocate surfaces, decode embedded raster content, and apply their own platform limits. See the [compiler limits](docs/design.md).
