# Changelog

## 0.3.15 (2026-12-11)

- Team tasks can link to prerequisites within a project. Open prerequisites show a Blocked indicator, and completing the last one clears it (AXI-309).
- Team projects support colour, Active and Paused states, shared ordering, archive and restore. Admins can permanently delete archived projects. Shared notes and documents are kept with their links cleared (AXI-310).
- Fixed Personal sidebar shortcuts so archived projects are hidden until restored (AXI-389).
- Improved workspace layouts with more fluid spacing and compact widgets (AXI-375).
- Added the public product site and docs reader, with platform-specific installer links (AXI-387, AXI-388, AXI-390).

## 0.3.14 (2026-12-10)

- Added in-place task moves to the Personal Local API (AXI-371). Read or set `parentId` using the issue routes and list direct children with `?parent=`. Existing task keys, linked notes and time entries are preserved.
- Reject invalid hierarchy changes and unknown task payload fields with HTTP 400. The OpenAPI document now describes task payloads and parent filtering.

## 0.3.13 (2026-12-05)

- Bundled Poppins for offline use and standardized control heights at 36 px and 42 px, with 30 px rounded status filters.
- Refined the shared workspace navigation, page headers, project cards, and fixed-width task boards. Task cards support both drag and keyboard moves.
- Added custom palette previews and local theme saving, plus JSON export and import from Appearance and the Team theme menu.
- Added Team saved task views, priority filters, and task labels. Saved views are scoped to their project where applicable.
