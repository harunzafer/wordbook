import type { Language, Suggestion } from '$lib/types';
import { capitalize } from '$lib/utils/text';

/** The autocomplete list shows this many */
export const MAX_SUGGESTIONS = 10;

/** A suggestion with its Zipf frequency score, which is only used for sorting */
export interface RankedSuggestion extends Suggestion {
	/** -1 for words without a score: these are rare words or phrases, so they go last */
	frequency: number;
}

export interface SuggestIndex {
	name: string;
	partitionKey: string;
	sortKey: string;
}

export const PREFIX_INDEX: SuggestIndex = {
	name: 'prefixIndex',
	partitionKey: 'prefix',
	sortKey: 'word'
};

/** Same as PREFIX_INDEX, but with accents stripped. Only non-English words are in it. */
export const ASCII_PREFIX_INDEX: SuggestIndex = {
	name: 'asciiPrefixIndex',
	partitionKey: 'asciiPrefix',
	sortKey: 'ascii'
};

export interface SuggestQuery {
	index: SuggestIndex;
	/** Case-sensitive start of the word, as stored */
	sortPrefix: string;
}

/**
 * Decide which queries find every suggestion for what the user typed
 * Suggestions still work without the optional ones, just with fewer results.
 */
export function planQueries(
	prefix: string,
	lang: Language
): { required: SuggestQuery; optional: SuggestQuery[] } {
	const prefixLower = prefix.toLowerCase();
	// The accent-stripped index can only match input that has no accents itself
	const isAscii = /^[\x20-\x7e]+$/.test(prefixLower);
	const optional: SuggestQuery[] = [];

	if (isAscii) {
		// Lets "ecole" find "école"
		optional.push({ index: ASCII_PREFIX_INDEX, sortPrefix: prefixLower });
	}

	if (lang === 'de') {
		// German nouns are stored capitalized ("Buch")
		optional.push({
			index: isAscii ? ASCII_PREFIX_INDEX : PREFIX_INDEX,
			sortPrefix: capitalize(prefixLower)
		});
	}

	return { required: { index: PREFIX_INDEX, sortPrefix: prefixLower }, optional };
}

/**
 * Remove duplicates and return the best suggestions: exact matches first, then the most
 * common words, then alphabetically. Accents and case are ignored.
 */
export function rankSuggestions(items: RankedSuggestion[], prefix: string): Suggestion[] {
	const prefixLower = prefix.toLowerCase();
	const foldedKey = (item: Suggestion) => (item.ascii ?? item.word).toLowerCase();
	const isExact = (item: Suggestion) =>
		foldedKey(item) === prefixLower || item.word.toLowerCase() === prefixLower;

	const unique = new Map(items.map((item) => [`${item.word}_${item.lang}`, item]));

	return (
		[...unique.values()]
			.sort((a, b) => {
				const exact = Number(isExact(b)) - Number(isExact(a));
				if (exact !== 0) return exact;
				if (a.frequency !== b.frequency) return b.frequency - a.frequency;

				const [keyA, keyB] = [foldedKey(a), foldedKey(b)];
				return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
			})
			.slice(0, MAX_SUGGESTIONS)
			// eslint-disable-next-line @typescript-eslint/no-unused-vars
			.map(({ frequency, ...suggestion }) => suggestion)
	);
}
