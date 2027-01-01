# Implement Client-Side Caching

**Status:** Completed
**Story:** 003-PERF

## Overview
Add caching for API responses to reduce redundant requests.

## Goals
- Implement simple cache utility
- Cache word lookups
- Cache suggestions
- Set expiration policy

## Acceptance Criteria
- [x] Cache utility created in `src/lib/utils/`
- [x] Word lookup results cached
- [x] Suggestions cached
- [x] Cache has TTL (time-to-live)
- [x] Works in browser storage or memory

## Technical Notes
- Port cache logic from old util/cache.ts
- Use localStorage or in-memory Map
- Set reasonable TTL (e.g., 30 minutes)

## Related Files
- `/home/harun/workspace/wordbook-frontend/src/lib/util/cache.ts`

## Dependencies
- Task 003 (lookup API)
- Task 004 (suggest API)

## Result
- `src/lib/utils/cache.ts`: in memory, 30 minutes, at most 200 entries each for words and suggestions.
- Memory instead of localStorage: nothing to clean up, and a reload always gets fresh data.
- Failed requests and missing words are not cached. Nothing is cached on the server.
