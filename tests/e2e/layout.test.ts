import type { Locator, Page } from '@playwright/test';
import { expect, savePreferences, test } from './test';

const PAGES = ['', '/about', '/contact', '/privacy', '/terms', '/en-de/book', '/missing'];

async function expectNoSidewaysScroll(page: Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow, `sideways scroll on ${page.url()}`).toBeLessThanOrEqual(0);
}

async function expectOnScreen(page: Page, element: Locator) {
	await expect(element).toBeVisible();
	const box = await element.boundingBox();
	expect(box!.x).toBeGreaterThanOrEqual(0);
	expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const width of [320, 375, 768, 1280]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 800 } });

		// German has the longest words
		for (const path of PAGES) {
			test(`/de${path} does not scroll sideways`, async ({ page, open }) => {
				await open(`/de${path}`);
				await expectNoSidewaysScroll(page);
			});
		}
	});
}

test.describe('on a small phone', () => {
	test.use({ viewport: { width: 320, height: 700 } });

	for (const locale of ['en', 'fr', 'de', 'it', 'pl', 'pt', 'es', 'tr']) {
		test(`the language tooltip fits and points at its button (${locale})`, async ({
			page,
			open
		}) => {
			await open(locale === 'en' ? '/' : `/${locale}`);
			await expectOnScreen(page, page.getByRole('status'));

			const arrow = (await page.getByTestId('tooltip-arrow').boundingBox())!;
			const button = (await page.locator('summary').boundingBox())!;
			const tip = arrow.x + arrow.width / 2;
			expect(tip).toBeGreaterThan(button.x);
			expect(tip).toBeLessThan(button.x + button.width);
		});
	}

	test('menus stay on screen', async ({ page, open }) => {
		// Portuguese has the most special characters
		await savePreferences(page, { language: 'pt' });
		await open('/');

		await page.getByRole('button', { name: 'Special characters keyboard' }).click();
		await expectOnScreen(page, page.getByRole('group', { name: 'Special characters keyboard' }));
		await page.keyboard.press('Escape');

		await page.locator('summary').click();
		await expectOnScreen(page, page.locator('details ul'));
		await page.keyboard.press('Escape');

		await page.getByRole('button', { name: 'Change website language' }).click();
		await expectOnScreen(page, page.getByRole('button', { name: 'Türkçe' }));
	});
});

test('every language has a flag', async ({ page, open }) => {
	await savePreferences(page, { language: 'fr' });
	await open('/');
	const flags = await page.locator('.fi').evaluateAll((elements) =>
		elements.map((element) => ({
			flag: element.className,
			url: getComputedStyle(element).backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
		}))
	);

	// Both current choices are on screen, and not just an image on an element without height
	await expect(page.locator('.fi:visible')).toHaveCount(2);

	// The current choice of both menus, and their 8 website and 7 translation languages
	expect(flags).toHaveLength(17);
	for (const { flag, url } of flags) {
		expect(url, `image of ${flag}`).toBeDefined();
		if (url?.startsWith('http')) expect((await page.request.get(url)).status(), flag).toBe(200);
	}
});
