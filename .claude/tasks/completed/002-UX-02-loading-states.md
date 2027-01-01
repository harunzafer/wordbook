# Add Loading States and Skeletons

**Status:** Completed
**Story:** 002-UX

## Overview
Add loading indicators and skeleton screens for better UX.

## Goals
- Add loading spinners for API calls
- Create skeleton screens for word lookup
- Show loading state in autocomplete

## Acceptance Criteria
- [x] Loading spinner/skeleton for word lookup page
- [x] Loading indicator in autocomplete dropdown
- [x] DaisyUI loading components used
- [ ] Smooth transitions: skipped, see Result

## Technical Notes
- Use DaisyUI loading, skeleton components
- Show while fetching from API
- Consider Svelte transitions

## Related Files
- Components from tasks 009, 010, 011

## Dependencies
- Task 011 (word lookup page)
- Task 009 (autocomplete)

## Result
- A progress bar at the top of the page, placeholders in place of the translations when going from word to word, and a spinner in the search box.
- All of them wait 150 ms (`src/lib/utils/delayed.svelte.ts`), so they don't flash when the answer comes quickly.
- No extra transitions: daisyUI's own animations were enough.
- Fixed: a slow answer could replace newer suggestions, or open the list after a search was submitted.
