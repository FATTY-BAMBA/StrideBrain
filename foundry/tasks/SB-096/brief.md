# SB-096 — Batched saved comparisons on Home

Issue #96, read on 7 December 2026. Base main: 4bac48aaecd44394fcfbd0befd9377535eae26b4.

Home must read saved comparisons with a statement count independent of the number of compared open jobs. Preserve authorization, freshness, per-job failure isolation and all visible Home output. No new connections, cross-request caching, paid evaluation or hosted work.
