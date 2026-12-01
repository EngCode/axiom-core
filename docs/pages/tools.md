# Tools

**Routes:** `/tools` catalog · `/tools/:toolId` workspace ·
**Status:** image utilities shipped ·
**Sources:** [`src/pages/tools.tsx`](../../src/pages/tools.tsx),
[`src/pages/tool-workspace.tsx`](../../src/pages/tool-workspace.tsx),
[`src/lib/tools/tools.ts`](../../src/lib/tools/tools.ts)

Tools are local utilities for design and development — not profile or app settings. The catalog is
built to grow: every tool has an id, category, description and its own route.

## Catalog

- Search across name, description and keywords.
- Category filters (Image, Colour) with counts.
- Recently opened tools, stored in `localStorage` (`axiom.tools.recent`).
- Cards link to `/tools/<id>`; unknown ids render a not-found state.

## Shipped tools

| Tool | Category | What it does |
| --- | --- | --- |
| **Resize** | Image | width/height with locked aspect ratio and 25/50/75/100 % presets |
| **Convert** | Image | PNG, JPEG and WebP output with quality for lossy formats |
| **Tint** | Colour | colour wash with adjustable strength |
| **Palette** | Colour | extracts dominant colours and copies hex values |
| **Contrast** | Colour | checks text contrast and saves colour pairs |

Processing runs in a canvas in the WebView. Files never leave the machine.

## Adding a tool

1. Add a `ToolDefinition` to `TOOLS` in `src/lib/tools/tools.ts` (id, name, category, keywords, icon).
2. If it is an image tool, add a mode to `ToolControls` and `applyTool` in the workspace.
3. If it is a different kind of tool, add a workspace branch keyed by tool id.
4. The catalog, search, filters, recent list and top-bar title read from the registry; no extra
   navigation code.

## Next

- Additional image formats and bulk export.
- SVG optimiser and pattern generator.
- Tool-specific recent files (paths only, no uploads).


## Batch processing and presets

Choose multiple images, then use **Apply to selected** to process them with the same
settings. In Resize, each selected image uses the scale set on the active image.
Each result keeps its own file extension and each failure appears on its own row.
Inputs and outputs stay local. Image tools accept files up to 32 MiB and encode outputs
up to 8,192 pixels per side and 32 megapixels.

Save named presets for Resize, Convert, Tint, or Contrast. The contrast checker
compares the unrounded result to WCAG thresholds and shows the foreground and
background together. See [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
