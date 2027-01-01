# Post-Deployment Verification and Monitoring

**Status:** Completed
**Story:** 009-DEPLOY

## Overview
Verify production deployment works correctly and set up monitoring.

## Goals
- Test all features in production
- Verify analytics working
- Check performance metrics
- Monitor for errors

## Acceptance Criteria
- [x] All pages accessible on wordbook.ca
- [x] Word lookup works in production
- [x] All language pairs functional
- [x] Analytics showing data
- [x] No production errors in Vercel logs
- [x] Performance acceptable (Lighthouse check)
- [x] Browser check: navigation links, UI language switching, mobile view, no console errors (from 008-TESTING-01; passed on a local production build, repeat in production)

## Technical Notes
- Test thoroughly on production
- Check Vercel logs for any errors
- Monitor analytics dashboard
- Compare with old site to ensure feature parity

## Related Files
- Production URL

## Dependencies
- Task 030 (deployment)

## Notes
Checked on wordbook.ca on 2026-12-31, after PR #6 was deployed:
- 50 HTTP checks and 32 headless browser checks passed. No errors from the lookup or suggest APIs since the deploy.
- Lighthouse (mobile), homepage and `/en-fr/book`: performance 100, best practices 100, SEO 100, accessibility 96 (some buttons have no accessible name; see 006-A11Y-01).
- Open risk: earlier logs had a few `ProvisionedThroughputExceededException` errors. The table and both indexes are provisioned at 1 read unit each.
