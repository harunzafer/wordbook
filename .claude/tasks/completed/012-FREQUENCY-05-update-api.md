# Update Suggest API to Sort by Frequency

**Status:** Completed
**Story:** 012-FREQUENCY

## Overview
Modify the suggest API to return results sorted by word frequency (most common first).

## Goals
- Include frequency in API response
- Sort suggestions by frequency
- Handle missing frequency values

## Acceptance Criteria
- [x] Frequency included in DynamoDB projection
- [x] `transformSuggestion()` includes frequency
- [x] Sorting logic added to `getSuggestions()`
- [x] API returns suggestions in correct order
- [x] Missing frequencies handled gracefully

## Technical Notes
- Add frequency to ProjectionExpression
- Sort ascending if using rank (1 = most common)
- Sort descending if using score (1.0 = most common)
- We use a Zipf score, so sort descending; words without one go last, then alphabetically
- Keep exact matches first
- Add credit for FrequencyWords / OpenSubtitles (CC BY-SA 4.0) to the About page

## Related Files
- `src/routes/api/suggest/+server.ts`

## Dependencies
- Task 035-4 (database updated)

## Notes
- All result pages are read before ranking. Some prefixes ("con": 3.5 MB) exceed DynamoDB's 1 MB page, so common words would be missed otherwise.
- `frequency` is not sent to the browser.
- Works without frequency data (alphabetical), so it can be deployed before the upload.
