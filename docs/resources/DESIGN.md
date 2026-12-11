# Axiom Core design system

The design should be changeable without touching features. That means every colour, radius,
font and shadow a component uses is a **semantic token**, never a literal value.

```
tokens (CSS variables)  →  themes (token sets)  →  primitives (ui.tsx)
        →  patterns (page header, card header, empty state, row)
        →  screens (dashboard, issues, projects, notes)
```

## 1. Tokens

Defined once in `src/index.css`, exposed to Tailwind through `@theme inline`, so components use
ordinary utilities (`bg-surface`, `text-fg-muted`, `border-line`).

### Colour

| Token | Utility | Used for |
| --- | --- | --- |
| `--canvas` | `bg-canvas` | app background |
| `--surface` | `bg-surface` | cards, sidebar, dialogs |
| `--surface-2` | `bg-surface-2` | inputs, hover fills, chips |
| `--surface-3` | `bg-surface-3` | pressed / nested fills |
| `--line` / `--line-strong` | `border-line` | separators, control borders |
| `--fg` | `text-fg` | primary text |
| `--fg-muted` | `text-fg-muted` | secondary text |
| `--fg-subtle` | `text-fg-subtle` | metadata, placeholders |
| `--accent` | `bg-accent` / `text-accent` | links, active states, done, selection |
| `--accent-strong` | `bg-accent-strong` | filled primary buttons (paired with `--accent-fg`) |
| `--accent-soft` | `bg-accent-soft` | selected pills, tints |
| `--accent-fg` | `text-accent-fg` | text on accent |
| `--ok`, `--warn`, `--danger`, `--info` | `text-ok` … | status semantics |
| `--ok-soft`, `--warn-soft`, `--danger-soft` | `bg-warn-soft` … | status backgrounds |

Status colours are semantic, not decorative: amber means in-progress, the accent means done,
rose means overdue/urgent. Keep that mapping when re-theming.

### Type

| Token | Utility | Notes |
| --- | --- | --- |
| `--font-sans` | `font-sans` | Poppins for UI and body text |
| `--font-mono` | `font-mono` | Poppins for keys, counts, and code in the app |
| `--font-display` | `font-display` | Poppins for page and note titles |

Poppins ships with the app so the typeface is available offline. Use tabular numerals for aligned counts and times.

Type scale in use: 10–11 px metadata, 12–13 px UI, 20–27 px headings, 30–44 px hero.

### Shape and depth

| Token | Utility | Notes |
| --- | --- | --- |
| `--radius-card` | `rounded-card` | cards, dialogs, palettes |
| `--radius-control` | `rounded-control` | buttons, inputs, menu rows |
| `--shadow-sm/md/lg` | `shadow-sm` … | floating layers only |

Classic uses 12 px card and 8 px control radii.

## 2. Themes

Classic is the default, and saved theme choices take precedence. Palette values live in
[theme styles](../../src/styles/themes). Appearance controls backgrounds and per-page overrides.
Issues, Calendar and Projects share a neutral workspace background built from the current
theme's canvas and surface tokens. Reserve saturated colors for actions, project identity,
and task status. Keep fine grain on panels and the shell so form controls stay easy to scan.

Appearance and the Team theme menu let you build a palette from a preset. Set background,
panel, text, and accent colors, preview the palette, and save it to this app profile. Export
a palette as an `.axiom-theme.json` file and import it on another device or browser. The preset
supplies the color scheme and status colors. Theme files contain palette settings and a name.

## 3. Components

### Primitives (`src/components/ui.tsx`)

| Component | Variants / props |
| --- | --- |
| `Button` | `primary`, `secondary`, `ghost`, `danger` · 36 px `sm`, 42 px `md` (default) |
| `IconButton` | square, shares button sizes, requires `label` |
| `Input`, `Select` | 36 px `controlSize="sm"` for toolbars, 42 px default for forms |
| Rounded filter pills | 30 px for compact status and count filters |
| `Card`, `CardHeader` | surface + border + `rounded-card` |
| `Progress` | optional `color` for per-project bars |
| `Modal` | portal, Escape + backdrop close, scroll lock |
| `Field` | label + control stack |
| `Avatar`, `Kbd`, `EmptyState`, `PageHeader` | presentational |

### Domain components

`IssueRow`, `StatusIcon`, `PriorityIcon`, `DueChip`, `ProjectDot`, `StatusPicker`,
`PriorityPicker`, `IssueDialog`, `CommandPalette`, `ThemePicker`, `Sidebar`, `Topbar`,
`AppShell`.

### Patterns

- **Page**: `PageHeader` (eyebrow, display title, description, actions). The workspace uses the available width. Documentation and account settings keep a reading-width limit.
- **Task board**: fixed-width columns scroll inside the page. Task cards show the title first and group secondary details below. The move menu provides a keyboard alternative to dragging.
- **Card**: `Card` + `CardHeader` + content; dividers use `divide-line/60`.
- **List row**: 28–30 px tall, hover fill, metadata on the right.
- **Empty state**: icon in a circle, one sentence, one action.
- **Overlay**: palette or dialog, never both at once.

### Control states

| State | Treatment |
| --- | --- |
| Rest | Secondary buttons and sidebar workspace tabs share a textured face, a soft reflection, and an inset rim. Selects use a matte face and text fields use a recessed fill. |
| Hover | Secondary buttons and sidebar workspace tabs brighten slightly and cast a shallow shadow. |
| Pressed, selected, open | Use a darker face, an inset shadow and a visible border. Match the existing ARIA or SDK state. |
| Focus visible | Keep a theme-accent outline independent of hover and selection. |
| Disabled | Reduce emphasis and keep the resting geometry. |

Use the shared `Button`, `Input`, and `Select` primitives. Apply `.selection-tab` to route
links or toggle controls that select a view. Use `.selection-tray` for grouped view controls
with a 2 px inset. Its radius includes the inset and border so the curves align.
Use the 150 ms transition in [interactions.css](../../src/styles/interactions.css) for state
changes. Respect reduced motion and keep hovered controls in their original layout.

### Dashboard widgets

The ribbon mark uses crimson on ink in Classic, crimson on charcoal in Graphite, copper in Paper, and steel blue in Mist. In-app branding follows the current theme. The installer and tray use Classic artwork.

Shared panels use translucent faces, soft shadows, and a subtle inset highlight. Apply `material-panel` to card surfaces and `material-grid` or `material-stack` to related page layouts. The pointer light follows the mouse on these surfaces where hover is supported. Reduced motion and forced colors disable the light, and touch uses the static treatment.

Use `StatisticCard` for short summaries. Align the icon and label at the start and the value at the end. Compact cards use 16 px inline and 14 px top padding. Reserve the bottom of charted cards for the plot. Dashboard list widgets divide the header from rows and put secondary details at the end of the row.

Use `StatisticGrid` to wrap and cap metric cards based on the space inside the workspace. On wide four-card rows, the spare space holds a short note and a decorative orbit. The orbit settles after two passes and stays still when reduced motion is enabled. Dashboard notes and summary widgets also cap their card widths while task rows can use more space.

The toolbar and page content share a responsive side inset. Card headers use 16 px inline and 10 px block padding. Reserve dialog close-button clearance in the heading area, then use symmetric insets for the form body.

Use a single primary heading, then group metrics, deadlines, and activity by purpose.
Use shared cards with a consistent heading and inset content when a widget contains rows.
Give graphs readable totals and labels. Keep dates, status, and progress text available
alongside graphics, and let widgets stack on narrow screens.
Base chart series on stored records and label the measured quantity. Show a due date as a marker
when its record has no start date. Keep decorative animation local, play it briefly, and
provide a static presentation for reduced motion.

## 4. Change recipes

| Goal | Change |
| --- | --- |
| New accent colour | `--accent`, `--accent-soft`, `--accent-fg` in each theme |
| Warmer / cooler neutrals | canvas/surface/line tokens |
| Denser layout | row padding in `IssueRow`, type sizes in `index.css` consumers |
| New theme | the three steps above |
| New primitive | add to `ui.tsx`, use only semantic utilities, document it here |

Rules of thumb:

1. **No hex values in components.** If a colour is missing, add a token.
2. **No `rounded-lg`/`rounded-xl` in new code** — use `rounded-control` / `rounded-card`.
3. **Headings that belong to a theme** use `font-display`.
4. **Every interactive element** has hover, focus-visible and disabled states.
5. **Motion** stays 150–250 ms and respects `prefers-reduced-motion`.
6. **Contrast**: body text ≥ 4.5:1 against surface; metadata may be lighter but never the only
   carrier of meaning (pair it with an icon or label).

## 5. Explorations

`design/paper.html` and `design/terminal.html` are static mockups of two directions. They exist to
compare density, type and colour; the rendered images live in `docs/assets/styles/style-paper.png` and
`docs/assets/styles/style-terminal.png`. The mockups remain available as design studies.
