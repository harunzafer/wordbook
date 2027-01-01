import { defineConfig } from '@playwright/test';

const APP_PORT = 47173;
const DATABASE_PORT = 47174;
const CI = !!process.env.CI;

export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: true,
	forbidOnly: CI,
	// Deliberately no retries: a test that only passes the second time is broken, so let it fail
	retries: 0,
	// Only failing tests wait this long; it gives slow machines room
	expect: { timeout: 10_000 },
	workers: CI ? 2 : 4,
	reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${APP_PORT}`,
		browserName: 'chromium',
		locale: 'en-US',
		timezoneId: 'UTC',
		colorScheme: 'light',
		trace: 'retain-on-failure'
	},
	webServer: [
		{
			command: 'node tests/e2e/fake-dynamodb.ts',
			url: `http://127.0.0.1:${DATABASE_PORT}`,
			env: { PORT: String(DATABASE_PORT) },
			// Never test against a server left over from an earlier build
			reuseExistingServer: false
		},
		{
			command: `npm run build && npx vite preview --port ${APP_PORT} --strictPort`,
			url: `http://localhost:${APP_PORT}/about`,
			timeout: 180_000,
			reuseExistingServer: false,
			// These take priority over .env, so tests never use real AWS credentials
			env: {
				AWS_REGION: 'us-east-1',
				AWS_ACCESS_KEY_ID: 'test',
				AWS_SECRET_ACCESS_KEY: 'test',
				AWS_ENDPOINT_URL_DYNAMODB: `http://127.0.0.1:${DATABASE_PORT}`
			}
		}
	]
});
