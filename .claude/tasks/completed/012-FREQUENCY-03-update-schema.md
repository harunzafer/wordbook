# Update DynamoDB Schema

**Status:** Completed
**Story:** 012-FREQUENCY

## Overview
Add a `frequency` field to the DynamoDB word schema and update TypeScript types.

## Goals
- Define frequency field type
- Update TypeScript type definitions
- Document schema change

## Acceptance Criteria
- [x] Frequency field format decided (rank/score/occurrences)
- [x] TypeScript types updated in `src/lib/types.ts`
- [x] Schema change documented

## Technical Notes
- Field should be optional initially (backward compatibility)
- Consider default value for missing data
- No new GSI needed (sort in application layer)

## Related Files
- `src/lib/types.ts` (Word and Suggestion interfaces)

## Dependencies
- Task 035-2 (frequency format decided)

## Notes
- Optional `frequency` number on word items: a Zipf score. Types are in `src/lib/types/word.ts`.
- It is not part of the API response; it is only used for sorting.
