import { describe, expect, it } from 'vitest';
import type { Language } from '$lib/types';
import {
	ASCII_PREFIX_INDEX,
	MAX_SUGGESTIONS,
	PREFIX_INDEX,
	planQueries,
	rankSuggestions,
	type RankedSuggestion
} from './suggest';

const word = (
	word: string,
	frequency = -1,
	lang: Language = 'en',
	ascii?: string
): RankedSuggestion => ({ word, lang, frequency, ...(ascii ? { ascii } : {}) });

const ranked = (items: RankedSuggestion[], prefix: string) =>
	rankSuggestions(items, prefix).map((item) => item.word);

describe('rankSuggestions', () => {
	it('puts the most common words first', () => {
		expect(
			ranked([word('schola', 1.4), word('scholar', 3.6), word('school', 5.5)], 'scho')
		).toEqual(['school', 'scholar', 'schola']);
	});

	it('puts an exact match before more common words', () => {
		expect(ranked([word('books', 9), word('book', 1)], 'book')).toEqual(['book', 'books']);
	});

	it('ignores accents and case for an exact match', () => {
		const items = [word('écoles', 9, 'fr', 'ecoles'), word('école', 1, 'fr', 'ecole')];
		expect(ranked(items, 'Ecole')[0]).toBe('école');
		expect(ranked([word('buchen', 9, 'de'), word('Buch', 1, 'de')], 'buch')[0]).toBe('Buch');
	});

	it('puts words without a score last, alphabetically', () => {
		expect(ranked([word('boz'), word('boa'), word('boodle', 0.1)], 'bo')).toEqual([
			'boodle',
			'boa',
			'boz'
		]);
	});

	it('removes duplicates but keeps the same word in two languages', () => {
		const items = [word('mais', 3), word('mais', 6, 'fr'), word('mais', 6, 'fr')];
		expect(rankSuggestions(items, 'mais')).toEqual([
			{ word: 'mais', lang: 'fr' },
			{ word: 'mais', lang: 'en' }
		]);
	});

	it('returns only as many as the page shows', () => {
		const items = Array.from({ length: 50 }, (_, i) => word(`word${i}`, i));
		expect(rankSuggestions(items, 'wor')).toHaveLength(MAX_SUGGESTIONS);
	});
});

describe('planQueries', () => {
	it('also searches without accents when none were typed', () => {
		expect(planQueries('Ecole', 'fr')).toEqual({
			required: { index: PREFIX_INDEX, sortPrefix: 'ecole' },
			optional: [{ index: ASCII_PREFIX_INDEX, sortPrefix: 'ecole' }]
		});
		expect(planQueries('éco', 'fr').optional).toEqual([]);
	});

	it('also searches capitalized words in German', () => {
		expect(planQueries('buch', 'de').optional).toContainEqual({
			index: ASCII_PREFIX_INDEX,
			sortPrefix: 'Buch'
		});
		expect(planQueries('übu', 'de').optional).toEqual([{ index: PREFIX_INDEX, sortPrefix: 'Übu' }]);
	});
});
