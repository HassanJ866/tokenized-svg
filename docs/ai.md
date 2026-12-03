# Generating SVG with a model

Ask the model for editable TSVG as a single well-formed `<svg>` document. Use utilities for shading and common geometry, native paths and text for custom shapes and lettering, and stable IDs for editable objects.

```text
Return a single SVG XML document using Tailwind-SVG utilities.
Use <svg class="canvas-512"> and put each independently editable object in its own element or group with a stable id.
Use material-gold, material-metal, material-glass, material-wood, material-leather, or material-fabric for surfaces.
Use light-top-left, shadow-soft, texture-grain, and mask-fade-b where appropriate.
Use native SVG paths for custom silhouettes. Use only internal references.
Output source without a code fence or explanation.
```

Pass the result to `compile(text, { strict: true })`. Corrections can target an element's ID and change its classes or native geometry. The compiler shares equivalent resources across objects automatically.

## Transport and editing

Pack validated source with `pack()` when a tool needs to send or store a scene as fewer tokens. A tool can pass the `TSVG1` packet directly to `compile()` for rendering. Use `unpack()` before asking the model to inspect or edit the named objects. The manifest exposes the packet marker at `utilityManifest.packed.marker`. [Packed source API](reference.md#packed-tsvg)

The gallery benchmark measures representation size for complete scenes. Model evaluation tracks the prompt, generation, repair, and edit tokens needed for an accepted image. [Benchmark methodology](benchmark.md)

## Editable utility vocabulary

For a smaller prompt vocabulary, read [the JSON manifest](utilities.json) and select the families your generator needs. Inside `u`, use geometry tuples such as `dot-110,90,56` or `box-30,20,80,40,4`, exact aliases such as `gold tl soft`, and prefixes such as `g-`, `t-`, and `a-`. Include long-form utilities where the compact vocabulary does not cover the concept.

Use `compileDetailed()` to return a model repair request with the diagnostic code, line and column, object ID, and utility when present. Keep the repair scoped to that named object when the error is local.

## Grammar for generation

Tailwind-SVG uses XML for structure and small choice sets inside `class` attributes. This grammar describes a strict generation subset. Use the SVG attribute grammar for the outer XML, and the [utility reference](reference.md) for family-specific values and ranges.

```ebnf
classes       = utility, { whitespace, utility } ;
utility       = align | family, "-", ( keyword | decimal | arbitrary ) ;
align         = "center" | "center-x" | "center-y" ;
family        = "canvas" | "x" | "y" | "cx" | "cy" | "x1" | "x2" | "y1" | "y2"
              | "w" | "h" | "size" | "r" | "rx" | "ry" | "rounded"
              | "fill" | "stroke" | "stroke-width" | "opacity"
              | "translate" | "translate-x" | "translate-y" | "rotate" | "scale" | "skew-x" | "skew-y"
              | "material" | "gradient" | "radial" | "texture" | "pattern" | "seed"
              | "light" | "highlight" | "roughness" | "bevel" | "occlusion"
              | "shadow" | "mask" | "clip" | "blend" | "filter" | "blur" | "warp" | "glow" | "saturate"
              | "motion" | "motion-duration" | "motion-delay" | "motion-repeat" | "motion-ease" | "motion-origin" ;
arbitrary     = "[", argument, "]" ;
argument      = ? family-specific value without square brackets ? ;
keyword       = ? predefined name, or width x height for canvas ? ;
decimal       = [ "+" | "-" ], ( digit, { digit }, [ ".", digit, { digit } ] | ".", digit, { digit } ) ;
digit         = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" ;
whitespace    = " ", { " " } ;
```

Use finite alternatives for materials, lighting directions, textures, and shadows when implementing constrained decoding. Add the supported preset names and plugin rules for your application. Arbitrary values are parsed in the context of their utility family.
