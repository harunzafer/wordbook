import { describe, expect, it } from 'vitest';
import { capitalize, spellingsToTry, stripTrailingSlash } from './text';

describe('capitalize', () => {
	it('uppercases only the first letter', () => {
		expect(capitalize('buch')).toBe('Buch');
		expect(capitalize('übung')).toBe('Übung');
		expect(capitalize('')).toBe('');
	});
});

describe('spellingsToTry', () => {
	it('tries the word as typed, then lowercase, then capitalized', () => {
		expect(spellingsToTry('BUCH')).toEqual(['BUCH', 'buch', 'Buch']);
	});

	it('does not repeat a spelling', () => {
		expect(spellingsToTry('buch')).toEqual(['buch', 'Buch']);
		expect(spellingsToTry('Buch')).toEqual(['Buch', 'buch']);
	});
});

describe('stripTrailingSlash', () => {
	it('removes the slash except from the root', () => {
		expect(stripTrailingSlash('/fr/')).toBe('/fr');
		expect(stripTrailingSlash('/fr/about')).toBe('/fr/about');
		expect(stripTrailingSlash('/')).toBe('/');
	});
});
