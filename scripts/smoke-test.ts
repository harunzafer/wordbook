/**
 * Check that a deployed site can really reach the database: one lookup and one suggestion
 * search. The browser tests use a fake database, so they can't notice a problem there.
 *
 * Usage: node scripts/smoke-test.ts https://wordbook.ca
 */
const site = process.argv[2];
if (!site) throw new Error('Usage: node scripts/smoke-test.ts <site address>');

async function post(path: string, body: object) {
	const response = await fetch(new URL(path, site), {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(10_000)
	});
	if (!response.ok) throw new Error(`${path} answered ${response.status}`);
	return response.json();
}

async function check() {
	const word = await post('/api/lookup', { word: 'buch', from_lang: 'de', to_lang: 'en' });
	if (word.word !== 'Buch' || !word.translations?.length) {
		throw new Error(`Looking up "buch" returned ${JSON.stringify(word).slice(0, 200)}`);
	}

	// Needs both the accent-stripped index and the frequency scores
	const suggestions = await post('/api/suggest', { prefix: 'ecole', lang: 'fr' });
	const words = suggestions.map((suggestion: { word: string }) => suggestion.word);
	if (words[0] !== 'école' || words[1] !== 'écoles') {
		throw new Error(`Suggestions for "ecole" were ${JSON.stringify(words)}`);
	}
}

// A new deployment can take a moment to answer everywhere
const ATTEMPTS = 5;
for (let attempt = 1; ; attempt++) {
	try {
		await check();
		console.log(`${site} works: lookup and suggestions both answer correctly.`);
		break;
	} catch (error) {
		console.error(
			`Attempt ${attempt} of ${ATTEMPTS}:`,
			error instanceof Error ? error.message : error
		);
		if (attempt === ATTEMPTS) process.exit(1);
		await new Promise((resolve) => setTimeout(resolve, 5000));
	}
}
