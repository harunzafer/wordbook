import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import {
	baseLocale,
	cookieName,
	extractLocaleFromHeader,
	extractLocaleFromUrl,
	isLocale,
	localizeUrl
} from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { stripTrailingSlash } from '$lib/utils/text';

/**
 * Send visitors who open a URL without a language prefix to their own language: the one they
 * picked before (cookie), or else their browser's. URLs with a prefix are always respected.
 * Crawlers normally send neither, so they get the English page they asked for.
 */
const handlePreferredLocale: Handle = ({ event, resolve }) => {
	const isPageVisit =
		event.request.headers.get('sec-fetch-dest') === 'document' &&
		event.route.id !== null &&
		!event.route.id.startsWith('/api/');

	if (isPageVisit && extractLocaleFromUrl(event.url) === baseLocale) {
		const saved = event.cookies.get(cookieName);
		const preferred = isLocale(saved) ? saved : extractLocaleFromHeader(event.request);

		if (preferred && preferred !== baseLocale) {
			const url = localizeUrl(event.url, { locale: preferred });

			return new Response(null, {
				status: 307,
				headers: {
					location: stripTrailingSlash(url.pathname) + url.search,
					'cache-control': 'private, no-store',
					vary: 'Accept-Language, Cookie'
				}
			});
		}
	}

	return resolve(event);
};

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) => html.replace('%paraglide.lang%', locale)
		});
	});

export const handle: Handle = sequence(handlePreferredLocale, handleParaglide);
