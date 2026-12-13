# SB-113 — One look everywhere, Part 2

Started 13 December 2026 from merged main `2ea90ca6c27efff78555d5d298807a385f80303f` after PR #116.
Branch: `build/sb-113-one-look-part-two`.

Read issue #113 and verified owner-authored comments 7607765461 and 7664888927.
Scope: sections 8–13 (ListToolbar, FormGrid/optional fields, read-only facts,
status badges, date/file presentation, empty states), design-system rules,
regression tests and local screenshots.

The two Part 2 additions: record tab rules span the main area's full width on
every tab, and the price list stacks at 390px with its price visible without
sideways scrolling. Retain the accepted common left edge and stable header.

No data, permissions, calculations, routes, schema, fixtures, palette, fonts
or dependencies change. No page redesign. No paid evaluation or hosted work.
Part 1 evidence is preserved in the part-one-* files and existing screenshots.
