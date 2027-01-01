import type { PageLoad } from './$types';
import { browser } from '$app/environment';
import { error } from '@sveltejs/kit';
import type { Language } from '$lib/types/language';
import { ALL_LANGUAGES } from '$lib/types/language';
import type { LookupResponse } from '$lib/types';
import { Cache } from '$lib/utils/cache';

const lookups = new Cache<LookupResponse>();

export const load: PageLoad = async ({ params, fetch }) => {
	const { fromLang, toLang, word } = params;

	// Validate both languages are supported
	if (
		!ALL_LANGUAGES.includes(fromLang as Language) ||
		!ALL_LANGUAGES.includes(toLang as Language)
	) {
		throw error(400, `Unsupported language pair: ${fromLang}-${toLang}`);
	}

	// Validate that either fromLang or toLang is English
	if (fromLang !== 'en' && toLang !== 'en') {
		throw error(400, 'One language must be English');
	}

	// Validate word parameter
	if (!word || word.trim().length === 0) {
		throw error(400, 'Word parameter is required');
	}

	// Keep the casing: the lookup API needs it for German nouns and proper names
	const normalizedWord = word.trim();

	const cacheKey = `${fromLang}-${toLang}/${normalizedWord}`;
	const cached = lookups.get(cacheKey);
	if (cached) {
		return {
			word: cached.word,
			notFound: false,
			fromLang: fromLang as Language,
			toLang: toLang as Language,
			translations: cached
		};
	}

	// Fetch translations in the specified direction (fromLang -> toLang)
	try {
		const response = await fetch('/api/lookup', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				word: normalizedWord,
				from_lang: fromLang,
				to_lang: toLang
			})
		});

		let translations: LookupResponse | null = null;
		if (response.ok) {
			translations = await response.json();
			// This also runs on the server, where a cache would be shared by all visitors
			if (browser && translations) lookups.set(cacheKey, translations);
		}

		return {
			// Prefer the dictionary's own spelling ("book" for /en-fr/Book)
			word: translations?.word ?? normalizedWord,
			notFound: response.status === 404,
			fromLang: fromLang as Language,
			toLang: toLang as Language,
			translations
		};
	} catch (err) {
		console.error('Error fetching translations:', err);
		return {
			word: normalizedWord,
			notFound: false,
			fromLang: fromLang as Language,
			toLang: toLang as Language,
			translations: null
		};
	}
};
