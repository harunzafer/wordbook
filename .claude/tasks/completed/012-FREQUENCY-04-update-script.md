# Generate Database Update Script

**Status:** Completed
**Story:** 012-FREQUENCY

## Overview
Create and run a script to batch update all word entries in DynamoDB with frequency data.

## Goals
- Create update script
- Batch update all word entries
- Handle words not in frequency list

## Acceptance Criteria
- [x] Script created in `/scripts/` directory
- [x] Includes dry-run option
- [x] Progress logging implemented
- [x] Successfully updates all word entries
- [x] Words without frequency are left unchanged (the API sorts them last)

## Technical Notes
- Use UpdateItem to set only `frequency`. BatchWriteItem replaces whole items and could wipe definitions.
- Needs on-demand billing first, and separate write credentials: the app's key is read-only and should stay that way
- Handle throttling with retry logic
- Log progress every 100 items
- Test with small subset first

## Related Files
- Create: `/scripts/update-word-frequencies.ts`
- Input: `/scripts/data/word-frequencies.json`

## Dependencies
- Task 035-2 (frequency data available)
- Task 035-3 (schema defined)

## Notes
- `scripts/upload-frequencies.ts` is written. Dry run: 332,409 words, about 1.02 million write units, $0.64.
- Tested against a local stand-in for DynamoDB, including resuming after a failure.
- Run on the real table on 2027-01-01: all 332,409 words updated in about 7 minutes. 5,000 words compared with the backup: score set, every other field identical.
