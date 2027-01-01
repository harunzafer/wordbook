# Obtain and Parse Frequency Data

**Status:** Completed
**Story:** 012-FREQUENCY

## Overview
Download the selected frequency data source and parse it into a usable format.

## Goals
- Download frequency data file
- Parse into JSON or CSV format
- Validate data quality

## Acceptance Criteria
- [x] Frequency data downloaded
- [x] Data parsed into usable format (JSON/CSV)
- [x] Common words validated (the, be, to, of, and)
- [x] Data saved in `/scripts/data/` directory

## Technical Notes
- Store as word-frequency pairs
- Normalize to lowercase
- Format: Zipf score, log10 of occurrences per billion words, 2 decimals ("the" 7.49, "school" 5.51, "scholarly" 2.51). Unlike ranks or raw counts, it is comparable between languages.
- Source: FrequencyWords 2018, see `completed/012-FREQUENCY-01-research-sources.md`
- Cover all 8 languages and keep only words in our dictionary; the full lists are about 140 MB

## Related Files
- Create: `/scripts/data/word-frequencies.json` (or similar)
- Parser script if needed

## Dependencies
- Task 035-1 (data source selected)

## Notes
- `scripts/download-table.ts` saves the table to `scripts/data/wordbook.jsonl` (640,318 items; also a full backup). Needs on-demand billing, switched on 2026-12-31.
- `scripts/add-frequencies.ts` writes `scripts/data/frequencies.jsonl`: 332,409 words with a score.
- Single words with a score: en 75%, es 69%, fr 67%, it 64%, tr 63%, pt 62%, pl 61%, de 59%.
- `scripts/data/` is ignored by git because the repo is public.
