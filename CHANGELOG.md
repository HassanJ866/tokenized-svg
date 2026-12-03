# Changelog

## Unreleased

- Add lossless `TSVG1` packing and unpacking to the JavaScript API, CLI, and playground. The compiler accepts packed input directly and validates packet size and integrity.
- Add the packed format marker and version to the utility manifest.
- Share a filterable 35-image gallery between the landing page and playground. Show measured packed token savings on each card.
- Animate every gallery scene and add directional drift with `motion-drift` or `mv-`. The checked-in SVGs show the still versions.
- Generate the homepage and README savings figures from the same benchmark used by the gallery. Verify byte-identical SVG exports for every packed example.
- Wrap long lines in both editor tabs and style the vertical scrollbar.

## 1.0.0-rc.1

- Publishable TypeScript compiler and CLI workspace with deterministic SVG output and a machine-readable utility manifest.
- Compact `u` syntax for geometry tuples, materials, lighting, and motion.
- Specular highlights, roughness, raised edges, contact occlusion, and six additional material presets.
- Native motion for floating, spinning, swaying, pulsing, bouncing, and drawing paths. Includes static exports.
- Structured diagnostics, reference and output budgets, and atomic CLI writes.
- GitHub Actions validation and a Pages workflow that builds the playground from the repository entry point.
