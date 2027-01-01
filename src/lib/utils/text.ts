/**
 * Uppercase the first letter and leave the rest unchanged
 */
export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
