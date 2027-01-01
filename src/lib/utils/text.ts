/**
 * Uppercase the first letter and leave the rest unchanged
 */
export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Remove a trailing slash from a path, except for the root ("/fr/" -> "/fr")
 * SvelteKit redirects to this form, so links meant for crawlers should use it directly.
 */
export function stripTrailingSlash(path: string): string {
	return path.length > 1 ? path.replace(/\/$/, '') : path;
}
