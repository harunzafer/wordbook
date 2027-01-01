# Accessibility Review and Improvements

**Status:** Completed
**Story:** 006-A11Y

## Overview
Review and improve accessibility (a11y) across the app.

## Goals
- Test keyboard navigation
- Add ARIA labels where needed
- Ensure proper heading hierarchy
- Test with screen reader

## Acceptance Criteria
- [x] All interactive elements keyboard accessible
- [x] Autocomplete has proper ARIA attributes
- [x] Forms have labels
- [x] Heading hierarchy is logical (h1, h2, h3)
- [x] Color contrast meets WCAG AA
- [x] No accessibility warnings in browser console

## Technical Notes
- DaisyUI provides good defaults
- Focus on search/autocomplete interaction
- Use axe DevTools or Lighthouse for testing

## Related Files
- All components, especially autocomplete and forms

## Dependencies
- Task 024 (after responsive is done)

## Notes
- Checked 2027-01-01 with axe-core: 52 scans across pages, open menus, phone and desktop widths, light and dark themes. 5 distinct problems before, none after.
- The search box is now a proper combobox with a visible highlight; menus and lists close with Escape, and the suggestion list also closes with Tab.
- Added names for the menu and language buttons, `lang` attributes on English content and translations, and an h1 on every page.
- Raised text contrast on primary in the dark theme, in `src/app.css`.
- Not tested with a real screen reader (NVDA, VoiceOver).
