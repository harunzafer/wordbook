# Post-Deployment Verification and Monitoring

**Status:** In Progress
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
- [ ] Word lookup works in production
- [ ] All language pairs functional
- [x] Analytics showing data
- [ ] No production errors in Vercel logs
- [ ] Performance acceptable (Lighthouse check)
- [ ] Browser check: navigation links, UI language switching, mobile view, no console errors (from 008-TESTING-01; passed on a local production build, repeat in production)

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
Checked 2026-12-31:
- Lowercase German nouns (`/de-en/buch`) fail in production until the lookup fix is deployed.
- Logs show `prefixAsciiIndex` errors on every suggestion request until the suggest fix is deployed.
- Logs also show a few `ProvisionedThroughputExceededException` errors: the table and both indexes are provisioned at 1 read unit each.
