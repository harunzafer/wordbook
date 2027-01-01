# Performance Optimization Pass

**Status:** Completed
**Story:** 003-PERF

## Overview
Optimize app performance (bundle size, loading speed, etc.).

## Goals
- Run Lighthouse audit
- Optimize images (if any)
- Check bundle size
- Add preloading where beneficial

## Acceptance Criteria
- [x] Lighthouse score > 90 (Performance)
- [x] No unused dependencies
- [ ] Critical CSS inlined: skipped, first paint was 0.8 s even with the old, larger stylesheet
- [x] Fonts optimized
- [x] Images optimized (if applicable)

## Technical Notes
- SvelteKit + Tailwind should be fast by default
- Check Vite build output for bundle sizes
- Consider lazy loading if needed

## Related Files
- `vite.config.ts`, all components

## Dependencies
- Task 024 (UI complete)

## Result
- Lighthouse (mobile, live site, before this change): homepage performance 99, word page 100.
- `src/flags.css` has only the flags we use, instead of the whole flag-icons stylesheet: CSS went from 500 KB to 109 KB (98 KB to 17 KB compressed).
- No unused dependencies, web fonts or photos to optimize. JavaScript files are at most 12 KB compressed.
