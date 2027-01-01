import { expect, test } from './test';

test.describe('in French', () => {
	test.use({ locale: 'fr-FR' });

	test('finds an accented word typed without accents and opens it', async ({
		page,
		open,
		search,
		options
	}) => {
		await open('/fr');
		await search.fill('ecole');
		await expect(options).toHaveText([/^école\s*FR$/, /^écoles\s*FR$/, /^école maternelle\s*FR$/]);

		await options.first().click();
		await expect(page).toHaveURL('/fr/fr-en/%C3%A9cole');
		await expect(page.getByRole('table')).toContainText('school');
	});

	test('finds typed words in English and the chosen language', async ({ page, open, search }) => {
		await open('/fr');
		const table = page.getByRole('table');
		const searches = [
			{ typed: 'livre', path: '/fr/fr-en/livre', translation: 'book' },
			{ typed: 'book', path: '/fr/en-fr/book', translation: 'livre' },
			{ typed: 'ecole', path: '/fr/fr-en/%C3%A9cole', translation: 'school' }
		];
		for (const { typed, path, translation } of searches) {
			await search.fill(typed);
			await search.press('Enter');
			await expect(page).toHaveURL(path);
			await expect(table).toContainText(translation);
		}

		// Other languages are not searched
		await search.fill('kitap');
		await search.press('Enter');
		await expect(page).toHaveURL('/fr/en-fr/kitap');
		await expect(page.getByText('Aucune traduction trouvée')).toBeVisible();
	});

	test('links to the same spelling in the other language', async ({ page, open }) => {
		await open('/fr/en-fr/pain');
		await expect(page.getByRole('table')).toContainText('douleur');
		const link = page.getByRole('main').getByRole('link', { name: 'pain' });
		await expect(link).toHaveText('pain (Français → Anglais)');

		await link.click();
		await expect(page).toHaveURL('/fr/fr-en/pain');
		await expect(link).toHaveText('pain (Anglais → Français)');
		// The best translations first, not in alphabetical order
		await expect(page.locator('tbody td:last-child:not([colspan])')).toHaveText([
			'bread',
			'cake',
			'loaf',
			'loaf'
		]);
	});

	test('lists the most common words first', async ({ open, search, options }) => {
		await open('/fr');
		await search.fill('scho');
		await expect(options).toHaveText([/^school\s/, /^schools\s/, /^scholarship\s/, /^schola\s/]);
	});

	test('can be used with only the keyboard', async ({ page, open, search, options }) => {
		await open('/fr');
		await expect(search).toHaveAttribute('aria-expanded', 'false');

		await search.fill('boo');
		await expect(search).toHaveAttribute('aria-expanded', 'true');
		await search.press('ArrowDown');
		await search.press('ArrowDown');

		const selected = page.getByRole('option', { selected: true });
		await expect(selected).toHaveText(/^books/);
		await expect(search).toHaveAttribute(
			'aria-activedescendant',
			(await selected.getAttribute('id')) ?? 'missing'
		);
		// The highlight must be visible, not just announced
		await expect(selected.locator('> div')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(options.first().locator('> div')).toHaveCSS(
			'background-color',
			'rgba(0, 0, 0, 0)'
		);

		await search.press('Enter');
		await expect(page).toHaveURL('/fr/en-fr/books');
	});

	test('closes the list with Escape, Tab or a click elsewhere', async ({
		page,
		open,
		search,
		options
	}) => {
		await open('/fr');
		const ways = [
			() => search.press('Escape'),
			() => search.press('Tab'),
			() => page.getByRole('heading', { level: 1 }).click()
		];

		for (const close of ways) {
			await search.fill('');
			await search.fill('boo');
			await expect(options).toHaveCount(4);
			await close();
			await expect(options).toHaveCount(0);
		}
	});

	test('types special characters with the on-screen keys', async ({ page, open, search }) => {
		await open('/fr');
		const toggle = page.getByRole('button', { name: 'Clavier' });
		await toggle.click();
		await page.getByRole('button', { name: 'é', exact: true }).click();
		await expect(search).toHaveValue('é');

		await toggle.press('Escape');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	});

	test('says so when a word is not in the dictionary', async ({ page, open }) => {
		await open('/fr/en-fr/zzzzqqq');
		await expect(page.getByText('Aucune traduction trouvée')).toBeVisible();
		await expect(page.getByRole('table')).toHaveCount(0);
	});
});

test.describe('in German', () => {
	test.use({ locale: 'de-DE' });

	test('finds a capitalized noun typed in lowercase', async ({ page, open, search, options }) => {
		await open('/de');
		await search.fill('buch');
		await expect(options.first()).toHaveText(/^Buch\s*DE$/);

		await options.first().click();
		await expect(page).toHaveURL('/de/de-en/Buch');
		await expect(page.getByRole('table')).toContainText('book');
	});
});

test.describe('in Turkish', () => {
	test.use({ locale: 'tr-TR' });

	test('leads forms of a word to its entry', async ({ page, open, search }) => {
		await open('/tr');
		const searches = [
			{ typed: 'kitapları', form: 'kitapları', word: 'kitap', translation: 'book' },
			{ typed: 'GÜNLERİ', form: 'günleri', word: 'gün', translation: 'day' },
			// Without accents
			{ typed: 'kitaplari', form: 'kitapları', word: 'kitap', translation: 'book' }
		];
		for (const { typed, form, word, translation } of searches) {
			await search.fill(typed);
			await search.press('Enter');
			await expect(page).toHaveURL(`/tr/tr-en/${encodeURIComponent(form)}`);
			await expect(page.getByText(`${form} → ${word}`)).toBeVisible();
			await expect(page.getByRole('table')).toContainText(translation);
		}
	});

	test('leads a form to its entry even if the form has one, but not a name', async ({
		page,
		open
	}) => {
		// "günler" (days) has an entry with a strange translation
		await open('/tr/tr-en/günler');
		await expect(page.getByText('günler → gün')).toBeVisible();
		await expect(page.getByRole('table')).toContainText('day');
		await expect(page.getByRole('table')).not.toContainText('dies');

		await open('/tr/tr-en/verdi');
		await expect(page.getByText('verdi → vermek')).toBeVisible();

		await open('/tr/tr-en/Verdi');
		await expect(page.getByRole('table')).toContainText('verdi');
		await expect(page.getByText('→ vermek')).toHaveCount(0);
	});

	test('does not call a word a form of itself', async ({ page, open }) => {
		await open('/tr/tr-en/kitap');
		await expect(page.getByRole('table')).toContainText('book');
		await expect(page.getByText('kitap →')).toHaveCount(0);
	});
});
