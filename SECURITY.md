# Security

Report a suspected vulnerability through [private vulnerability reporting](https://github.com/HassanJ866/tokenized-svg/security/advisories/new) on GitHub. Include the package version, a minimal affected input, and the observed behavior. Keep unpublished vulnerability details in the private report.

## Input and execution boundary

Treat SVG imports and TOKENSVG1 packets as untrusted. Packets are checked for framing, decompressed size, and integrity. Rendered XML must pass static SVG and reference-graph validation. Bundled scenes generate their motion stylesheet from validated parameters. CLI configuration and plugin callbacks execute as ordinary JavaScript and must come from a trusted source.
