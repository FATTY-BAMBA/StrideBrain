# SB-113 — One look everywhere, Part 1

Source: GitHub issue #113 and owner-authored reviewer comment 7607765461,
read 12 December 2026. Base: main at 13268afb46d34acb51191abcdba4416446bef61d
(merged #115). Branch: build/sb-113-one-look-part-one.

This first pull request covers sections 1–7: frame, Panel sheets, widths,
tables and facts, links, buttons, page headers and section headings, with the
corresponding DESIGN_SYSTEM.md rules and tests. Part 2 (sections 8–13) starts
only after Part 1 is merged and has its own pull request.

Reviewer addition: workspace pages share the main area's left padding; width
caps extend right, never centre pages. Order tabs share that edge across tabs.
At 1920px verify title, tabs where present and first block align within 1px on
the orders list, overview, quote, actions, quotes list and Settings.

No data, permission, calculation, route, schema, fixture, palette, font or
dependency changes. No page redesigns. Preserve keyboard access, focus ring,
contrast and no-JavaScript list behavior. No paid evaluation or hosted work.

Owner answer 7653643983 confirms the standalone IdentityFrame screens retain
centred 480px Paper sheets and shadow, using --identity-width. The new 720px
--form-width applies inside the workspace. The left-edge rule applies only to
the workspace shell; /preview layout is unchanged. Add an unchanged sign-in
screenshot at 1920px beside the six alignment views.
