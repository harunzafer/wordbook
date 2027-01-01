import type { EnglishWordItem, NonEnglishTranslation, TranslationLanguage } from '$lib/types';

/** How much each earlier meaning counts against a translation, in Zipf points */
const MEANING_PENALTY = 0.5;

/** What ranking needs to know about an English word */
export type EnglishWordInfo = Pick<EnglishWordItem, 'word' | 'meanings' | 'frequency'>;

/**
 * Put the best English translations of a word first; they are stored alphabetically
 *
 * Common words go first, unless the word is only a minor meaning of theirs: "cake" is more
 * common than "bread", but French "pain" is the first meaning of "bread" and the second of "cake".
 */
export function rankTranslations(
	translations: NonEnglishTranslation[],
	word: string,
	lang: TranslationLanguage,
	englishWords: EnglishWordInfo[]
): NonEnglishTranslation[] {
	const scores = new Map(
		englishWords.map(({ word: english, meanings, frequency = -1 }) => {
			const position = meanings.findIndex((m) => m[`translations_${lang}`]?.includes(word));
			const earlierMeanings = position === -1 ? meanings.length : position;
			return [english, frequency - MEANING_PENALTY * earlierMeanings];
		})
	);
	const score = (t: NonEnglishTranslation) => scores.get(t.word) ?? -Infinity;

	return [...translations].sort((a, b) => {
		const [scoreA, scoreB] = [score(a), score(b)];
		return scoreA === scoreB ? 0 : scoreB - scoreA;
	});
}
