import * as m from '$lib/paraglide/messages.js';
import type { Language } from '$lib/types/language';

const LANGUAGE_NAME_MESSAGES: Record<Language, () => string> = {
	en: m.lang_en,
	fr: m.lang_fr,
	de: m.lang_de,
	it: m.lang_it,
	pl: m.lang_pl,
	pt: m.lang_pt,
	es: m.lang_es,
	tr: m.lang_tr
};

/**
 * Get a language's name in the current UI language
 */
export function getLanguageName(lang: Language): string {
	return LANGUAGE_NAME_MESSAGES[lang]?.() ?? lang;
}
