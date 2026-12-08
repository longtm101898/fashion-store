# ltm storefront design

Preserve the minimalist editorial storefront. Use Newsreader for display and editorial type and Be Vietnam Pro for interface and body text. Use solid color fields, fine seams, and restrained type. No gradients or emojis.

| Role | Color |
| --- | --- |
| Paper / `--surface-header-solid` | `#f7f3eb` |
| Chalk / `--surface-drawer-solid` | `#fffcf6` |
| Sand | `#e8e0d4` |
| Ink | `#211d19` |
| Brick | `#9d322a` |
| Seam (1px) | `#d7cec1` |
| Muted stone text on paper and chalk | `#5e554c` |

- Keep the sticky header isolated and fully opaque at z-30. Modal drawers use fully opaque chalk at z-50 over an ink-colored z-40 scrim. Use native modal focus management and lock background scroll while a modal is open.
- The mobile purchase bar uses solid chalk at z-35 with a 1px seam and a 46px brick button. Filter and option pills use chalk and fine seams with at least 44px hit targets. Free-delivery progress is a brick hairline on a seam-colored track.
- Use the shared ease-out curve `cubic-bezier(.23, 1, .32, 1)`: 180ms feedback, 220ms overlays and the sticky purchase bar, and 240ms side drawers. Animate only transform and opacity. Keep dialog surfaces opaque, restore focus immediately on dismissal, and disable transitions, animation and smooth scrolling under reduced motion.
- Keep small text at WCAG AA contrast (at least 4.5:1). Use tabular numerals on all prices.
- Use one visible, meaningful h1 per page and localized product image alternatives in the format `{Product Name} — {Color Name}`.
- Keep Vietnamese (default, `/vi`) and English (`/en`) at feature parity. Keep VND and USD independently selectable.
- Keep primary actions clear of floating platform controls, and let editorial type and illustrations breathe without clipping.
