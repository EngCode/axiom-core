# Changelog

## 0.3.14 (2026-12-10)

- Added in-place task moves to the Personal Local API (AXI-371). Read or set `parentId` using the issue routes and list direct children with `?parent=`. Existing task keys, linked notes and time entries are preserved.
- Reject invalid hierarchy changes and unknown task payload fields with HTTP 400. The OpenAPI document now describes task payloads and parent filtering.

## 0.3.13 (2026-12-05)

- Bundled Poppins for offline use and standardized control heights at 36 px and 42 px, with 30 px rounded status filters.
- Refined the shared workspace navigation, page headers, project cards, and fixed-width task boards. Task cards support both drag and keyboard moves.
- Added custom palette previews and local theme saving, plus JSON export and import from Appearance and the Team theme menu.
- Added Team saved task views, priority filters, and task labels. Saved views are scoped to their project where applicable.
