# Setup Testing Framework (Optional)

**Status:** Completed
**Story:** 007-DEVOPS

## Overview
Set up basic testing (unit tests for utilities, maybe e2e).

## Goals
- Choose testing framework (Vitest + Playwright suggested)
- Configure test setup
- Write a few sample tests

## Acceptance Criteria
- [x] Vitest configured for unit tests
- [x] Playwright configured for e2e (optional)
- [x] At least 2-3 utility function tests
- [x] Test command in package.json

## Technical Notes
- Old frontend had Playwright already
- Focus on critical paths: API calls, cache, utils
- Can be minimal for MVP

## Related Files
- `vite.config.ts`, create test files

## Dependencies
- Task 021 (cache utility for test examples)

## Notes
- 12 unit tests (Vitest) next to the code in `src/`, and 79 browser tests (Playwright) in `tests/e2e/`. See "Tests" in the README.
- Browser tests use a fake DynamoDB with 27 real words, so they need no AWS key.
- No retries, fixed waits or outside requests. Keep each test short: two long ones ran out of time, or came close, on a slow machine and were split.
- GitHub runs the tests and type-check before every deploy, then `scripts/smoke-test.ts` checks the live site against the real database.
- Lint is not part of it yet, because of 12 existing errors.
