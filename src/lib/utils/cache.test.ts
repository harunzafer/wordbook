import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Cache } from './cache';

const MINUTE = 60 * 1000;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('remembers values by key', () => {
	const cache = new Cache<string[]>();
	cache.set('a', []);
	expect(cache.get('a')).toEqual([]);
	expect(cache.get('b')).toBeUndefined();
});

test('forgets values after 30 minutes', () => {
	const cache = new Cache<number>();
	cache.set('a', 1);
	vi.advanceTimersByTime(29 * MINUTE);
	expect(cache.get('a')).toBe(1);
	vi.advanceTimersByTime(MINUTE);
	expect(cache.get('a')).toBeUndefined();
});

test('drops the oldest value when full', () => {
	const cache = new Cache<number>();
	for (let i = 0; i < 200; i++) cache.set(`${i}`, i);
	// Saving a value again makes it the newest
	cache.set('0', 0);
	cache.set('200', 200);

	expect(cache.get('0')).toBe(0);
	expect(cache.get('1')).toBeUndefined();
	expect(cache.get('2')).toBe(2);
	expect(cache.get('200')).toBe(200);
});
