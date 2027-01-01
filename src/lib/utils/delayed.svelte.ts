const DELAY = 150;

/**
 * Like the condition itself, but only becomes true once it has held for a moment
 * Loading indicators use this so they don't flash when the answer comes quickly.
 * Call it while a component is being set up, like `$effect`.
 */
export function delayed(condition: () => boolean) {
	let elapsed = $state(false);

	$effect(() => {
		if (!condition()) return;

		const timeout = setTimeout(() => (elapsed = true), DELAY);
		return () => {
			clearTimeout(timeout);
			elapsed = false;
		};
	});

	return {
		get current() {
			return elapsed && condition();
		}
	};
}
