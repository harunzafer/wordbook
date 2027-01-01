# Research and Select Frequency Data Source

**Status:** Completed
**Story:** 012-FREQUENCY

## Overview
Research available word frequency data sources and select the most appropriate one for Wordbook.

## Goals
- Identify available English word frequency datasets
- Evaluate license compatibility
- Select best option for integration

## Acceptance Criteria
- [x] At least 3 frequency data sources evaluated
- [x] License verified as compatible with commercial use
- [x] Data source selected and documented
- [x] Download URL/access method identified

## Options to Consider
- COCA (Corpus of Contemporary American English)
- British National Corpus (BNC)
- OpenSubtitles frequency lists
- Wiktionary/Wikipedia frequency data
- Google Books Ngrams

## Deliverable
Document selected source, rationale, and license information in this file.

## Related Files
None

## Dependencies
None

## Decision (2026-12-31)
**FrequencyWords 2018** by Hermit Dave, built from OpenSubtitles 2018.

- **License:** content is CC BY-SA 4.0 (code is MIT). Commercial use is allowed with attribution; if we publish the data or an adapted version of it, that has to use the same license.
- **Languages:** all 8 of ours, plus Dutch (for 011-I18N-01). Suggestions mix English with the visitor's language, so an English-only source is not enough.
- **Why it fits:** film and TV dialogue is close to everyday language, which suits learners.
- **Download:** `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/{lang}/{lang}_full.txt` (one `word count` pair per line, 9-29 MB per language)

### Test on 12 prefixes from our dictionary
- "scho" moves "school" from outside the first 7 to first; "the" is followed by there, they, them, then.
- Share of single words with a frequency: en 75%, es 78%, pt 77%, pl 67%, it 66%, tr 59%, fr 54%, de 37%. This is a small sample, not the whole dictionary.
- Words without one are mostly rare. Phrases ("maison de campagne") never have one, because the lists only hold single words.

### Other sources
| Source | Why not |
|---|---|
| wordfreq | Covers all our languages, but its README says it may not be used in projects developed with generative AI |
| Google Books Ngrams | CC BY 3.0, but very large, based on books, and to our knowledge has no Polish, Portuguese or Turkish |
| COCA / iWeb (wordfrequency.info) | English only, paid, and the data may not be passed on |
