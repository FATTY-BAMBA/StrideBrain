# SB-090 — Fewer database trips per page

Source: issue #90 and owner-authored Reviewer comment 7335010372, read fresh.
Base: ecca797671eb2659c780a05f4608e4d5b1b75932.

Halve database trips for five pages, a scripted assistant turn, stage update plus
render and quote-draft save plus render. Preserve rows, wording, authorization,
request boundaries, overlapping loaders, transaction isolation and the #87 barrier.
No paid evaluation or hosted work. Keep one draft PR for Product Director acceptance.
