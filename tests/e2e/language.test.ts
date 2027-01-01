import { expect, expectReady, savePreferences, test } from './test';

test.describe('with a French browser', () => {
	test.use({ locale: 'fr-FR' });

	test('opens in French, and remembers a switch to English', async ({ page, open }) => {
		await open('/');
		await expect(page).toHaveURL('/fr');
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

		await page.getByRole('button', { name: 'Changer la langue' }).click();
		await page.getByRole('button', { name: 'English' }).click();
		await expect(page).toHaveURL('/');
		await expect(page.locator('html')).toHaveAttribute('lang', 'en');

		await page.reload();
		await expectReady(page);
		await expect(page).toHaveURL('/');
	});

	test('respects a link to another language', async ({ page, open }) => {
		await open('/de');
		await expect(page).toHaveURL('/de');
		await expect(page.locator('html')).toHaveAttribute('lang', 'de');
	});

	test('keeps the language when following links', async ({ page, open }) => {
		await open('/fr');
		await page.getByRole('navigation').getByRole('link', { name: 'À propos' }).click();
		await expect(page).toHaveURL('/fr/about');
		await page.getByRole('contentinfo').getByRole('link').first().click();
		await expect(page).toHaveURL('/fr/privacy');
	});

	test('names the translation language and closes its menu with Escape', async ({ page, open }) => {
		await open('/fr');
		const button = page.locator('summary');
		const german = page.getByRole('button', { name: 'Deutsch' });
		await expect(button).toHaveAccessibleName('Langue de traduction : Français');

		await button.press('Enter');
		await expect(german).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(german).toBeHidden();
		await expect(button).toBeFocused();

		await button.click();
		await german.click();
		await expect(button).toHaveAccessibleName('Langue de traduction : Allemand');
	});
});

test('asks visitors with an unsupported language to choose one', async ({ page, open }) => {
	await open('/');
	const tooltip = page.getByRole('status');
	await expect(tooltip).toContainText('Select your language here');

	// The first choice also changes the language of the site
	await page.locator('summary').click();
	await page.getByRole('button', { name: 'Türkçe' }).click();
	await expect(page).toHaveURL('/tr');
	await expect(tooltip).toHaveCount(0);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 375, height: 700 } });

	test('navigates with the menu', async ({ page, open }) => {
		await savePreferences(page, { language: 'fr' });
		await open('/');
		await page.getByRole('button', { name: 'Menu' }).click();
		await page.getByRole('navigation').getByRole('link', { name: 'About' }).click();
		await expect(page).toHaveURL('/about');
	});
});
