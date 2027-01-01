# Add SEO Metadata and Open Graph Tags

**Status:** In Progress
**Story:** 001-SEO

## Overview
Add proper meta tags for SEO and social sharing.

## Goals
- Add meta title, description for each page
- Add Open Graph tags
- Add language meta tags
- Configure in layout and pages

## Acceptance Criteria
- [x] Each page has unique title and description
- [x] Open Graph tags for social sharing
- [ ] Language meta tags (hreflang)
- [x] Favicon configured (book-marked icon with light/dark theme support)

## Technical Notes
- Use SvelteKit's `<svelte:head>` blocks
- Dynamic titles based on page content
- Consider using a SEO component/utility

## Related Files
- All page components

## Dependencies
- Task 016 (i18n routing)
- Task 017 (static pages)

## Notes
- Tags are in `src/lib/components/Seo.svelte`, including canonical URLs and `noindex` for words that are not found.
- hreflang needs a separate URL per UI language. Task 016 chose a cookie-based locale instead, so `/fr/about` and `/about` are the same page. Decide whether to switch to URL-based locales.
- No `og:image` yet; there is no suitable image in the repo.
