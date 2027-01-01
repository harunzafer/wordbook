<script lang="ts">
	import { BookMarked } from 'lucide-svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import UILanguageSelector from './UILanguageSelector.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
</script>

<header class="navbar bg-base-100 shadow-sm">
	<div class="navbar-start">
		<nav class="dropdown lg:hidden">
			<div tabindex="0" role="button" class="btn btn-ghost" aria-label={m.aria_menu()}>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					class="h-5 w-5"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M4 6h16M4 12h8m-8 6h16"
					/>
				</svg>
			</div>
			<ul
				tabindex="-1"
				class="menu menu-sm dropdown-content bg-base-100 rounded-box z-[1] mt-3 w-52 p-2 shadow"
			>
				<li><a href={localizeHref('/')}>{m.nav_home()}</a></li>
				<li><a href={localizeHref('/about')}>{m.nav_about()}</a></li>
				<li><a href={localizeHref('/contact')}>{m.nav_contact()}</a></li>
			</ul>
		</nav>
		<a href={localizeHref('/')} class="btn btn-ghost text-xl">
			<BookMarked size={24} />
			Wordbook
		</a>
	</div>
	<nav class="navbar-center hidden lg:flex">
		<ul class="menu menu-horizontal px-1">
			<li><a href={localizeHref('/')}>{m.nav_home()}</a></li>
			<li><a href={localizeHref('/about')}>{m.nav_about()}</a></li>
			<li><a href={localizeHref('/contact')}>{m.nav_contact()}</a></li>
		</ul>
	</nav>
	<div class="navbar-end">
		<UILanguageSelector />
		<ThemeToggle />
	</div>
</header>
