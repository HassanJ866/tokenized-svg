# Utility catalog

Generated from the compiler registry. The [utility guide](reference.md) explains composition and extension.

## Geometry

**canvas** · `canvas-<size|widthxheight>`

Set SVG dimensions and viewBox.

`canvas-512` · `canvas-720x480`

**center** · `center`

Center against the nearest SVG viewport.

`center`

**center-x** · `center-x`

Center against the nearest SVG viewport.

`center-x`

**center-y** · `center-y`

Center against the nearest SVG viewport.

`center-y`

**x** · `x-<length>`

Set an SVG coordinate or dimension in user units.

`x-20`

**y** · `y-<length>`

Set an SVG coordinate or dimension in user units.

`y-20`

**cx** · `cx-<length>`

Set an SVG coordinate or dimension in user units.

`cx-20`

**cy** · `cy-<length>`

Set an SVG coordinate or dimension in user units.

`cy-20`

**x1** · `x1-<length>`

Set an SVG coordinate or dimension in user units.

`x1-20`

**y1** · `y1-<length>`

Set an SVG coordinate or dimension in user units.

`y1-20`

**x2** · `x2-<length>`

Set an SVG coordinate or dimension in user units.

`x2-20`

**y2** · `y2-<length>`

Set an SVG coordinate or dimension in user units.

`y2-20`

**w** · `w-<length>`

Set an SVG coordinate or dimension in user units.

`w-20`

**h** · `h-<length>`

Set an SVG coordinate or dimension in user units.

`h-20`

**size** · `size-<length>`

Set an SVG coordinate or dimension in user units.

`size-20`

**r** · `r-<length>`

Set an SVG coordinate or dimension in user units.

`r-20`

**rx** · `rx-<length>`

Set an SVG coordinate or dimension in user units.

`rx-20`

**ry** · `ry-<length>`

Set an SVG coordinate or dimension in user units.

`ry-20`

**rounded** · `rounded-<length>`

Set an SVG coordinate or dimension in user units.

`rounded-20`

## Paint

**stroke** · `stroke-<color>`

Set the stroke color.

`stroke-[#e0d6ed]`

**stroke-width** · `stroke-width-<length>`

Set the stroke width.

`stroke-width-2`

**opacity** · `opacity-<percent>|opacity-[<0..1>]`

Set opacity as a percentage or bracketed fraction.

`opacity-65` · `opacity-[.65]`

**fill** · `fill-<color>`

Set the fill color.

`fill-[#241f36]` · `fill-none`

**gradient** · `gradient-<preset>`

Paint a gradient preset or a ramp with up to 12 colors.

`gradient-midnight` · `gradient-dusk` · `gradient-pearl` · `gradient-lagoon` · `gradient-[#4647a8,#f0ad9a]`

**radial** · `radial-<preset>`

Paint a radial ramp or preset.

`radial-midnight` · `radial-dusk` · `radial-pearl` · `radial-lagoon` · `radial-[#f8f2cd,#3a457e]`

## Transforms

**translate** · `translate-<number>|<tuple>`

Compose with the native transform in utility order.

`translate-[5,10]`

**translate-x** · `translate-x-<number>|<tuple>`

Compose with the native transform in utility order.

`translate-x-5`

**translate-y** · `translate-y-<number>|<tuple>`

Compose with the native transform in utility order.

`translate-y-5`

**scale** · `scale-<number>|<tuple>`

Compose with the native transform in utility order.

`scale-2`

**rotate** · `rotate-<number>|<tuple>`

Compose with the native transform in utility order.

`rotate-[15,100,100]`

**skew-x** · `skew-x-<number>|<tuple>`

Compose with the native transform in utility order.

`skew-x-8`

**skew-y** · `skew-y-<number>|<tuple>`

Compose with the native transform in utility order.

`skew-y-5`

## Materials

**material** · `material-<preset>`

Paint a surface and supply its default texture and sheen.

`material-gold` · `material-metal` · `material-copper` · `material-chrome` · `material-glass` · `material-wood` · `material-leather` · `material-fabric` · `material-ceramic` · `material-obsidian` · `material-satin` · `material-enamel` · `material-marble` · `material-rubber` · `material-opal` · `material-anodized-metal`

## Textures

**texture** · `texture-<preset>`

Apply a seeded surface texture independently of paint.

`texture-grain` · `texture-brushed` · `texture-wood` · `texture-leather` · `texture-fabric` · `texture-stone` · `texture-paper` · `texture-veining` · `texture-pebbled` · `texture-haze` · `texture-none`

**pattern** · `pattern-<preset>`

Use a vector fill or overlay tile.

`pattern-dots` · `pattern-grid` · `pattern-weave`

**seed** · `seed-<1..65535>`

Set the procedural noise seed.

`seed-12`

## Lighting

**light** · `light-<preset>`

Aim gradients, highlights, and directional shadows.

`light-top-left` · `light-top-right` · `light-bottom-left` · `light-bottom-right` · `light-top` · `light-left` · `light-right` · `light-bottom`

**highlight** · `highlight-<preset>`

Choose the specular or rim treatment.

`highlight-gloss` · `highlight-rim` · `highlight-softbox` · `highlight-strip` · `highlight-none`

**roughness** · `roughness-<0..100>`

Control highlight width and intensity from polished to matte.

`roughness-32`

## Depth

**bevel** · `bevel-<preset>`

Add a raised edge with its own light and shade.

`bevel-soft` · `bevel-hard` · `bevel-none`

**occlusion** · `occlusion-<preset>`

Add a tight, soft contact shadow.

`occlusion-contact` · `occlusion-none`

**shadow** · `shadow-<preset>`

Apply a shadow preset.

`shadow-soft` · `shadow-hard` · `shadow-ambient` · `shadow-contact` · `shadow-lift` · `shadow-inset`

## Compositing

**mask** · `mask-<preset>`

Apply a mask preset or reference a local mask ID.

`mask-fade-t` · `mask-fade-r` · `mask-fade-b` · `mask-fade-l` · `mask-vignette` · `mask-[local-id]`

**clip** · `clip-<preset>`

Clip a silhouette or reference a local clipPath ID.

`clip-circle` · `clip-round` · `clip-diamond` · `clip-[local-id]`

**blend** · `blend-<preset>`

Set the blend operation.

`blend-normal` · `blend-multiply` · `blend-screen` · `blend-overlay` · `blend-darken` · `blend-lighten` · `blend-soft-light`

## Effects

**filter** · `filter-[local-id]`

Use an authored filter in place of generated filter stages.

`filter-[local-id]`

**blur** · `blur-<0..80>`

Blur the surface in SVG user units.

`blur-4`

**glow** · `glow-<color|soft>`

Add a tinted outer glow.

`glow-soft` · `glow-[#9ab8ff]`

**warp** · `warp-<0..80>`

Displace by procedural noise in SVG user units.

`warp-4`

**saturate** · `saturate-<0..400>`

Adjust saturation as a percentage.

`saturate-120`

## Motion

**motion** · `motion-<preset>`

Animate a transform or draw a stroked path.

`motion-float` · `motion-spin` · `motion-sway` · `motion-pulse` · `motion-bounce` · `motion-draw` · `motion-none`

**motion-drift** · `motion-drift-[<x>,<y>]`

Glide by a local offset and return to the starting position.

`motion-drift-[18,-6]`

**motion-duration** · `motion-duration-<100..30000>`

Set the animation duration in milliseconds.

`motion-duration-1800`

**motion-delay** · `motion-delay-<0..10000>`

Set the start delay in milliseconds.

`motion-delay-100`

**motion-repeat** · `motion-repeat-<1..10|loop>`

Set a finite number of plays or loop explicitly.

`motion-repeat-2` · `motion-repeat-loop`

**motion-ease** · `motion-ease-<preset>`

Set the timing curve.

`motion-ease-linear` · `motion-ease-in` · `motion-ease-out` · `motion-ease-in-out`

**motion-origin** · `motion-origin-[<x>,<y>]`

Set a local pivot in SVG user units.

`motion-origin-[360,200]`

## Compact geometry

**at** · `at-<x>,<y>`

Set two coordinates together.

`at-360,200`

**wh** · `wh-<width>,<height>`

Set width and height together.

`wh-720,480`

**dot** · `dot-<cx>,<cy>,<r>`

Place and size a circle.

`dot-360,200,75`

**box** · `box-<x>,<y>,<w>,<h>[,<rx>]`

Place and size a rectangle with optional corner rounding.

`box-50,300,400,100,8`

## Compact aliases

Exact aliases and prefix aliases are available inside the `u` attribute.

- `m-` expands to `material-`.
- `l-` expands to `light-`.
- `t-` expands to `texture-`.
- `sh-` expands to `shadow-`.
- `g-` expands to `gradient-`.
- `rg-` expands to `radial-`.
- `f-` expands to `fill-`.
- `o-` expands to `opacity-`.
- `sw-` expands to `stroke-width-`.
- `a-` expands to `motion-`.
- `mv-` expands to `motion-drift-`.
- `ms-` expands to `motion-duration-`.
- `d-` expands to `motion-delay-`.
- `n-` expands to `motion-repeat-`.
- `e-` expands to `motion-ease-`.

The [JSON manifest](utilities.json) also contains the complete list of exact aliases.

## Packed TSVG

The version 1 packet starts with `TSVG1`. Use `pack()` to encode editable TSVG, `unpack()` to edit it again, and `compile()` to generate standalone SVG. [Packed source API](reference.md#packed-tsvg)
