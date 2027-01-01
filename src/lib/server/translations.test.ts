import { expect, test } from 'vitest';
import type { EnglishWordMeaning, NonEnglishTranslation } from '$lib/types';
import { rankTranslations, type EnglishWordInfo } from './translations';

const english = (word: string, frequency: number | undefined, french: string[]) =>
	({
		word,
		frequency,
		meanings: french.map((translation) => ({ translations_fr: [translation] }))
	}) as {
		word: string;
		frequency?: number;
		meanings: Partial<EnglishWordMeaning>[];
	} as EnglishWordInfo;

const ranked = (word: string, translations: string[], englishWords: EnglishWordInfo[]) =>
	rankTranslations(
		translations.map((t) => ({ word: t }) as NonEnglishTranslation),
		word,
		'fr',
		englishWords
	).map((t) => t.word);

test('common translations come first', () => {
	const words = [english('casa', 2.9, ['maison']), english('house', 5.7, ['maison'])];
	expect(ranked('maison', ['casa', 'house'], words)).toEqual(['house', 'casa']);
});

test('a main meaning beats a minor meaning of a slightly more common word', () => {
	const words = [english('bread', 4.5, ['pain']), english('cake', 4.7, ['gâteau', 'pain'])];
	expect(ranked('pain', ['bread', 'cake'], words)).toEqual(['bread', 'cake']);
	expect(ranked('pain', ['cake', 'bread'], words)).toEqual(['bread', 'cake']);
});

test('words without a score or an entry go last and keep their order', () => {
	const words = [english('c', undefined, ['mot']), english('d', 3, ['mot'])];
	expect(ranked('mot', ['a', 'b', 'c', 'd'], words)).toEqual(['d', 'c', 'a', 'b']);
});
