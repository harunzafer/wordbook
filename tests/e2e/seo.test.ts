import { expect, test } from '@playwright/test';

// What search engines see: the HTML as sent by the server, without a browser
const SITE = 'https://wordbook.ca';
const canonical = (path: string) => `<link rel="canonical" href="${SITE}${path}"/>`;
const alternate = (lang: string, path: string) =>
	`<link rel="alternate" hreflang="${lang}" href="${SITE}${path}"/>`;

test('the homepage links to every language', async ({ request }) => {
	const html = await (await request.get('/fr')).text();
	expect(html).toContain('<html lang="fr">');
	expect(html).toContain(canonical('/fr'));
	expect(html).toContain(alternate('fr', '/fr'));
	expect(html).toContain(alternate('en', '/'));
	expect(html).toContain(alternate('x-default', '/'));
	expect(html.match(/hreflang=/g)).toHaveLength(9);
});

test('a word page describes the word under its dictionary spelling', async ({ request }) => {
	const html = await (await request.get('/de-en/buch')).text();
	expect(html).toContain('<title>Buch: German → English - Wordbook</title>');
	expect(html).toMatch(/<meta name="description" content="Buch \(German → English\): book/);
	expect(html).toContain('<meta property="og:title" content="Buch: German → English - Wordbook"/>');
	expect(html).toContain(canonical('/de-en/Buch'));
});

test('a missing word is not indexed', async ({ request }) => {
	const html = await (await request.get('/en-fr/zzzzqqq')).text();
	expect(html).toContain('<meta name="robots" content="noindex"/>');
	expect(html).not.toContain('rel="canonical"');
});

test('a word in the other language of the pair redirects to its own page', async ({ request }) => {
	for (const [path, target] of [
		['/en-fr/livre', '/fr-en/livre'],
		['/de/en-de/buch', '/de/de-en/Buch'],
		['/fr-en/school', '/en-fr/school']
	]) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect([response.status(), response.headers().location]).toEqual([307, target]);
	}
});

test('English-only pages point to their English address', async ({ request }) => {
	for (const path of ['/about', '/contact', '/privacy', '/terms']) {
		const html = await (await request.get(`/fr${path}`)).text();
		expect(html).toContain(canonical(path));
		expect(html).not.toContain('hreflang=');
	}
});

test('visitors are redirected to their language, crawlers are not', async ({ request }) => {
	const visit = async (path: string, headers: Record<string, string>) => {
		const response = await request.get(path, {
			maxRedirects: 0,
			headers: { 'sec-fetch-dest': 'document', ...headers }
		});
		return response.headers().location ?? response.status();
	};

	expect(await visit('/en-fr/book?x=1', { 'accept-language': 'tr' })).toBe('/tr/en-fr/book?x=1');
	expect(await visit('/', { 'accept-language': 'nl' })).toBe(200);
	expect(await visit('/de', { 'accept-language': 'fr' })).toBe(200);
	// A saved choice wins over the browser's language
	const saved = (locale: string) => ({ cookie: `PARAGLIDE_LOCALE=${locale}` });
	expect(await visit('/about', { 'accept-language': 'en', ...saved('de') })).toBe('/de/about');
	expect(await visit('/', { 'accept-language': 'fr', ...saved('en') })).toBe(200);
	// Crawlers don't say they want a document
	expect(await visit('/', { 'accept-language': 'fr', 'sec-fetch-dest': 'empty' })).toBe(200);
});
