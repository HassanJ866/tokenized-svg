# Motion and static exports

Add a motion preset to a shape or group. Use the long utility names in `class`, or the aliases in `u`.

```xml
<svg class="canvas-720x480">
  <g id="floating-product" transform="translate(22 3)" u="a-float ms-1800 n-loop">
    <circle id="body" u="dot-360,200,75 glass tl soft"/>
  </g>
  <path id="trace" d="M92 310C200 260 400 360 620 300" fill="none"
        u="stroke-[#afdef0] sw-3 a-draw ms-2000 d-250"/>
</svg>
```

| Control | Long form | Compact form |
|---|---|---|
| Preset | `motion-float`, `motion-spin`, `motion-sway`, `motion-pulse`, `motion-bounce`, `motion-draw`, `motion-none` | `a-float`, `a-spin`, `a-sway`, `a-pulse`, `a-bounce`, `a-draw`, `a-none` |
| Drift | `motion-drift-[18,-6]` | `mv-18,-6` |
| Duration | `motion-duration-1800` | `ms-1800` |
| Delay | `motion-delay-250` | `d-250` |
| Repeat | `motion-repeat-2`, `motion-repeat-loop` | `n-2`, `n-loop` |
| Easing | `motion-ease-linear`, `motion-ease-in`, `motion-ease-out`, `motion-ease-in-out` | `e-linear`, `e-in`, `e-out`, `e-in-out` |
| Pivot | `motion-origin-[360,200]` | `motion-origin-[360,200]` |

Defaults are 1,200 ms duration, zero delay, and one play. Spin is linear and other transforms ease in and out by default. Duration accepts whole milliseconds from 100 to 30,000, delay accepts 0 to 10,000, and a finite repeat count is 1 to 10. Drift glides to an offset in local SVG user units and returns to the starting position. A custom pivot uses user coordinates. Without one, spin, sway, and pulse use the shape center when available, then the viewport center. Put different transforms on a group and its child to combine them. The last transform utility wins on one object. Draw uses a separate slot and needs an explicitly stroked path with no authored dash pattern or pathLength.

The compiler emits native CSS keyframes scoped to generated attributes. It composes animated transforms with the SVG's existing transforms and sets the motion preference in the stylesheet. When using SVG as an HTML image, select a separately compiled still resource through the host page.

```sh
npx tailwind-svg input.tsvg -o scene.svg
npx tailwind-svg input.tsvg --static -o scene-still.svg
```

```html
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="scene-still.svg">
  <img src="scene.svg" alt="Glass sphere above a curved line">
</picture>
```

The JavaScript equivalent is `compile(source, { motion: 'static' })`. Every gallery example includes motion in its editable source. The playground initializes its Play or Still choice from the operating system preference and exports the selected variant. The gallery thumbnails and the checked-in `.svg` examples show the still versions.
