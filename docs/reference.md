# Utility and plugin reference

See the [generated utility catalog](utility-catalog.md) for all built-in values, or import `utilityManifest` from `tailwind-svg/manifest` for tooling. The package is typed ESM. `compile(source, options)` returns SVG or throws a `CompileError`. `compileDetailed(source, options)` returns `{ ok: true, svg, diagnostics: [] }` on success or `{ ok: false, diagnostics }` on failure.

## Compact source

Put short utilities in the source-only `u` attribute. The compiler resolves `class` first and `u` second. Unknown tokens in `u` are errors. Each tuple writes its individual geometry slots, so a later utility such as `w-90` can override the width from a tuple.

| Short form | Expansion |
|---|---|
| `at-110,90` | `x-110 y-90` |
| `wh-220,180` | `w-220 h-180` |
| `dot-110,90,56` | Circle position and radius |
| `box-30,20,80,40,4` | Rectangle position, dimensions, and optional corner radius |
| `glass tl soft` | `material-glass light-top-left shadow-soft` |
| `g-[#da8,#351e36] t-grain o-80` | Gradient, texture, and opacity |
| `a-float ms-1800 n-loop` | [Floating motion](motion.md) with a 1,800 ms duration and continuous playback |

### Packed TSVG

`pack(source)` takes SVG or utility SVG XML and returns a versioned `TSVG1` packet as text. Pass the packet directly to `compile()` or `compileDetailed()`. Use `unpack(packet)` to recover editable utility SVG and `isPacked(source)` to recognize the packet marker. Tools can read the marker and version from `utilityManifest.packed`.

```js
import { compile, pack, unpack } from 'tailwind-svg';

const packet = pack('<svg class="canvas-128"><circle id="badge" u="dot-64,64,40 gold soft"/></svg>');
const svg = compile(packet);
const editable = unpack(packet);
```

Packing normalizes XML formatting. It preserves semantic IDs, utility expressions, text spacing, and compiled SVG bytes. Run `tailwind-svg input.tsvg --pack` to pack through the CLI and `tailwind-svg input.packed.tsvg --unpack` to recover source. Packets use the same SVG validation path and report invalid transport data through the `invalid_packed` diagnostic.

## Geometry, paint, and transforms

| Utility | Parameters and behavior |
|---|---|
| `canvas-512`, `canvas-720x480`, `canvas-[720,480]` | SVG width, height, and viewBox in user units, from 1 to 16,384 per axis. |
| `x-20 y-30`, `cx-20 cy-30`, `x1-10 y1-20 x2-60 y2-55` | On circles and ellipses, `x` and `y` map to `cx` and `cy`. Otherwise they map to native coordinates. Use `x--20` for negative values. |
| `center`, `center-x`, `center-y` | Align to the nearest enclosing SVG viewport. Rectangles, images, nested SVGs, and `use` elements need explicit sizes in user units, px, or percentages for the centered axes. For circles and ellipses the center point is positioned directly. Text gains `text-anchor="middle"` if centering X without an existing anchor. |
| `w-120 h-80`, `size-80`, `r-22 rx-10 ry-5`, `rounded-8` | Dimensions and radii. `size` writes width and height. `rounded` writes the rect's `rx`. Brackets support explicit lengths such as `w-[50%]`. |
| `fill-slate`, `fill-[#da8]`, `stroke-white`, `stroke-width-2` | Named or hex paints, and functional colors such as `fill-[rgb(30 34 52)]`. Use `none` for no paint and `current` for `currentColor`. Palette aliases are white, black, red, blue, green, slate, ink, snow, and amber. |
| `opacity-65`, `opacity-[.65]` | Plain arguments are percent values. Bracketed values range from 0 to 1. |
| `translate-20`, `translate-[20,-8]`, `translate-x-5`, `translate-y-8`, `rotate-[20,50,50]`, `scale-[1.2,.9]`, `skew-x-8`, `skew-y-5` | Transform functions append to any native transform. Surviving functions keep class order and follow SVG transform-list semantics. |

## Materials and effects

| Family | Values |
|---|---|
| `material-*` | gold, metal, copper, chrome, glass, wood, leather, fabric, ceramic, obsidian, satin, enamel, marble, rubber, opal, anodized-metal |
| `gradient-*`, `radial-*` | midnight, dusk, pearl, lagoon. Custom gradients accept 2–12 colors and space stops evenly. Use `gradient-[#ab8,#432]` or a pipe to separate functions that contain commas, as in `gradient-[rgb(10,20,30)\|#cab]`. The pearl and lagoon presets are radial. |
| `light-*` | top-left, top-right, bottom-left, bottom-right, top, left, right, bottom |
| `highlight-*` | gloss, rim, softbox, strip, none |
| `roughness-*` | 0–100. Lower values sharpen highlights. Higher values spread and soften them. |
| `bevel-*`, `occlusion-*` | Bevel soft, hard, or none. Contact occlusion contact or none. |
| `texture-*` | grain, brushed, wood, leather, fabric, stone, paper, veining, pebbled, haze, none |
| `pattern-*` | dots, grid, weave |
| `seed-*` | Integer 1–65,535 for texture and displacement, defaults to 8. |
| `shadow-*` | soft, hard, ambient, contact, lift, inset |
| `mask-*` | fade-t, fade-r, fade-b, fade-l, vignette, or an arbitrary local ID such as `mask-[fade]` |
| `clip-*` | circle, round, diamond, or an arbitrary local ID. Circle fits the bounds and becomes elliptical on a non-square shape. |
| `blend-*` | normal, multiply, screen, overlay, darken, lighten, soft-light |
| `blur-*`, `warp-*` | Amount from 0 to 80 user units |
| `glow-*`, `saturate-*` | `glow-soft` or a color. Saturation is 0–400 percent. |
| `filter-[id]` | Apply an authored native filter with the given ID, replacing generated filters. |

A texture can supply its own base swatch or shade existing fill. A pattern can supply native pattern paint or overlay existing fill, including material gradients. Materials can provide default texture or sheen. Use `texture-none` and `highlight-none` to disable those components. A light adjusts gradient direction and shadow offset. On a solid-colored or unpainted element, it also enables a default highlight. Clipping and masking use ordinary SVG compositing, including its effect on the extent of shadows.

## Precedence and compatibility

- Last utility wins within a slot. `material-*`, `gradient-*`, `radial-*`, and `fill-*` share one paint slot. `center` occupies both position slots. A later `x-*` can replace only its X alignment. The `w-*`, `h-*`, and `size-*` utilities follow the same per-axis rule.
- Utilities write native attributes. Existing inline CSS still follows the SVG cascade. Native `filter` is replaced when a utility produces a filter. Effects on groups act on the composite group. Filter, clip, and mask utilities based on object bounds need nonzero width and height.
- Unrecognized classes carry through by default. Names under built-in prefixes are reserved. With `strict: true`, unknown utilities raise errors. Recognized utilities with invalid arguments always raise errors.
- Author IDs and nested groups are retained. For multiple SVGs inserted inline, use a unique `idPrefix` per compile and keep user-authored IDs unique across the host document. Standalone images scope IDs to the file.
- Accepted input is well-formed SVG XML in the static subset or a `TSVG1` packet containing that XML. Use a browser with native SVG filter support for the complete appearance. [Implementation notes](design.md)

## Plugins and presets

Use exact strings or regular expressions. A regex must match the complete token. Use a slot to declare conflicts. Definitions are generated only when a winning rule applies, validated as static SVG, and deduplicated.

```js
import { compile } from 'tailwind-svg';

const studio = {
  shortcuts: {
    'studio-coin': 'material-gold light-top-left shadow-contact studio-edge-2',
  },
  rules: [{
    match: /^studio-edge-(1|2|3)$/,
    resolve(_token, [width]) {
      return {
        slot: 'studio.edge',
        apply({ set, define }) {
          const id = define('<linearGradient><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#a96838"/></linearGradient>');
          set('stroke', `url(#${id})`);
          set('stroke-width', width);
        },
      };
    },
  }],
};

const source = '<svg class="canvas-80"><circle class="center r-24 studio-coin"/></svg>';
const image = compile(source, { strict: true, presets: [studio] });
```

Later presets and top-level rules take priority over earlier presets and built-in rules. A shortcut expands at its original class position. Rules and shortcuts are trusted integration code. Model-generated inputs should supply SVG source strings only. For the CLI, export the options object as the config module's default export.
