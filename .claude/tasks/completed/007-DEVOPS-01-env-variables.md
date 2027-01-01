# Setup Environment Variables for Production

**Status:** Completed
**Story:** 007-DEVOPS

## Overview
Configure environment variables for Vercel deployment.

## Goals
- Document all required environment variables
- Create .env.example file
- Configure in Vercel dashboard
- Test in production-like environment

## Acceptance Criteria
- [x] `.env.example` with all required vars documented
- [x] AWS credentials configured for production
- [x] DynamoDB region and config set
- [x] Verified environment vars work locally with .env file

## Technical Notes
- AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
- Keep .env out of git (.gitignore)
- Use Vercel environment variables for production

## Related Files
- `.env.example` (create)
- `.gitignore`

## Dependencies
- Task 001 (DynamoDB setup)

## Notes
- Verified 2026-12-31: lookups work in production and locally with `.env`.
- Removed `PUBLIC_API_BASE_URL` from `.env.example`; nothing reads it.
