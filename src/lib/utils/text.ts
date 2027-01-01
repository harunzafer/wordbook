/**
 * Uppercase the first letter and leave the rest unchanged
 */
export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Spellings to try when looking up a word, in order: as typed, lowercase, capitalized
 * Dictionary keys keep their original casing (German nouns, proper names).
 * The language matters for Turkish, where the lowercase of I is ı, and of İ is i.
 */
export function spellingsToTry(word: string, lang?: string): string[] {
	const lower = word.toLowerCase();
	return [...new Set([word, word.toLocaleLowerCase(lang), lower, capitalize(lower)])];
}

/**
 * Remove a trailing slash from a path, except for the root ("/fr/" -> "/fr")
 * SvelteKit redirects to this form, so links meant for crawlers should use it directly.
 */
export function stripTrailingSlash(path: string): string {
	return path.length > 1 ? path.replace(/\/$/, '') : path;
}
