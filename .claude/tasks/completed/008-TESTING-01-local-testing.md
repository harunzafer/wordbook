# Complete Local Development Testing

**Status:** Completed (remaining checks moved to 009-DEPLOY-01)
**Story:** 008-TESTING

## Overview
Comprehensive testing of the entire app locally before deployment.

## Goals
- Test all features end-to-end
- Test all language pairs
- Test all pages and links
- Verify API calls work correctly

## Acceptance Criteria
- [x] Word lookup works for all language pairs
- [x] Autocomplete returns suggestions
- [~] All navigation links work
- [~] i18n language switching works
- [x] Static pages load correctly
- [~] No console errors
- [~] Mobile view tested

## Technical Notes
- Go through user journey: search, lookup, navigate
- Test edge cases (missing words, empty searches)
- Check error handling

## Related Files
- All components and pages

## Dependencies
- All feature tasks (001-023)

## Notes
- Tested 2026-12-31 against a local production build, over HTTP only (no browser).
- Found and fixed: suggestions queried a non-existent index (`prefixAsciiIndex`, now `asciiPrefixIndex`), and German nouns could not be looked up because they are stored capitalized.
- Items marked `[~]` need a browser and moved to 009-DEPLOY-01.
