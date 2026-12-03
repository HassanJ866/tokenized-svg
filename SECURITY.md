# Security

Report a suspected vulnerability through [private vulnerability reporting](https://github.com/HassanJ866/tailwind-svg/security/advisories/new) on GitHub. Include the package version, a minimal affected input, and the observed behavior. Keep unpublished vulnerability details in the private report.

## Input and execution boundary

Treat TSVG, SVG markup, and model-generated content as untrusted. Input goes through a static SVG allowlist, local-reference validation, and complexity budgets. A separately generated motion stylesheet contains only compiler-controlled selectors, timing values, and keyframes. CLI configuration and plugin callbacks execute as ordinary JavaScript and must come from a trusted source.

Use an isolated, resource-limited image renderer for externally supplied images. The compiler budgets the SVG structure and generated filters. Renderers allocate surfaces, decode embedded raster content, and apply their own platform limits. See the [compiler limits](docs/design.md).
