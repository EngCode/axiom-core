# Themes and design tokens

Classic uses a near-black canvas with a crimson accent and Inter text. It is the
current theme and the fallback for saved Paper, Terminal, or other retired IDs.
Background settings stay available under **User → Appearance**.

| Responsibility | File |
| --- | --- |
| Theme IDs, metadata, and saved preferences | [Theme registry](../../src/lib/themes/registry.ts) |
| Classic token values | [Classic stylesheet](../../src/styles/themes/classic.css) |
| Semantic Tailwind utilities and base styles | [App stylesheet](../../src/index.css) |
| Theme switching menu | [Theme picker](../../src/components/appearance/theme-picker.tsx) |

Add new stylesheets under src/styles/themes/ with the same semantic tokens as
Classic. Import the stylesheet from src/index.css and add its metadata to the
registry. Verify the picker, Appearance settings, contrast, focus rings, and
overlays. The picker appears when more than one theme is available.

The Paper and Terminal mockups and screenshots are archived design studies.
