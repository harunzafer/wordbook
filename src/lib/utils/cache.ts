const MAX_ENTRIES = 200;
const MAX_AGE = 30 * 60 * 1000;

/**
 * Remembers API responses in memory until the page is reloaded
 * Entries expire after 30 minutes, and the oldest make room for new ones.
 */
export class Cache<T> {
	#entries = new Map<string, { value: T; expires: number }>();

	get(key: string): T | undefined {
		const entry = this.#entries.get(key);
		return entry && entry.expires > Date.now() ? entry.value : undefined;
	}

	set(key: string, value: T): void {
		// Maps keep insertion order, so delete first to make this the newest entry
		this.#entries.delete(key);
		this.#entries.set(key, { value, expires: Date.now() + MAX_AGE });

		if (this.#entries.size > MAX_ENTRIES) {
			const [oldest] = this.#entries.keys();
			this.#entries.delete(oldest);
		}
	}
}
