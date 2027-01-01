/**
 * Shared setup for the browser tests. Import `test` and `expect` from here.
 *
 * To keep tests reliable:
 * - open pages with `open()`, which waits until the page responds to input
 * - wait for a result with `await expect(...)`, never for an amount of time
 * - to see a loading state, keep the answer back with `hold()` instead of making it slow
 */
import { test as base, expect, type Locator, type Page } from '@playwright/test';

interface Fixtures {
	open: (path: string) => Promise<void>;
	/** Keep back the answers of an API until the returned function is called */
	hold: (path: string) => Promise<() => void>;
	search: Locator;
	options: Locator;
}

export const test = base.extend<Fixtures>({
	page: async ({ page, baseURL }, use) => {
		const problems: string[] = [];
		page.on('pageerror', (error) => problems.push(error.message));

		await page.route('**/*', (route) => {
			const url = new URL(route.request().url());
			// Vercel only serves its analytics script in production
			if (url.pathname.startsWith('/_vercel/')) {
				return route.fulfill({ contentType: 'text/javascript', body: '' });
			}
			if (url.origin === baseURL) return route.continue();

			problems.push(`Request to another site: ${url.href}`);
			return route.abort();
		});

		await use(page);
		expect(problems, 'errors on the page').toEqual([]);
	},

	open: async ({ page }, use) => {
		await use(async (path) => {
			await page.goto(path);
			await expectReady(page);
			await page.addStyleTag({
				content:
					'*, *::before, *::after { transition: none !important; animation: none !important; }'
			});
		});
	},

	hold: async ({ page }, use) => {
		await use(async (path) => {
			let release = () => {};
			const released = new Promise<void>((resolve) => (release = resolve));
			await page.route(path, async (route) => {
				await released;
				await route.fallback();
			});
			return release;
		});
	},

	search: async ({ page }, use) => use(page.getByRole('combobox')),
	options: async ({ page }, use) => use(page.getByRole('option'))
});

/** The layout sets data-theme once the page is interactive; input before that would be lost */
export async function expectReady(page: Page) {
	await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
}

/** Save preferences as if the visitor had chosen them before */
export async function savePreferences(page: Page, saved: { theme?: string; language?: string }) {
	await page.addInitScript(({ theme, language }) => {
		if (theme) localStorage.setItem('wordbook-theme', theme);
		if (language) localStorage.setItem('wordbook-preferred-language', language);
	}, saved);
}

export { expect };
