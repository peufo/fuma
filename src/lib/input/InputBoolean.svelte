<script lang="ts">
	import { CheckIcon } from '@lucide/svelte'
	import type { RemoteFormField } from '$app/server'
	import Issues from './Issues.svelte'
	import type { InputProps } from './type.js'
	import type { Snippet } from 'svelte'
	import './squircle.css'

	let {
		field,
		label,
		checked = $bindable(),
		hint,
		labelAppend,
		variant = 'checkbox',
		issues = true,
		class: klass,
		disabled,
		...props
	}: {
		label: string
		field?: RemoteFormField<boolean>
		/**
		 * Sans `field`, l'état lié. Avec, l'état initial du champ — celui-ci prend ensuite
		 * le relais et devient la source de vérité.
		 */
		checked?: boolean
		hint?: string
		/** Rendu à droite du libellé, dans le `label`: un clic dessus bascule la case. */
		labelAppend?: Snippet
		variant?: 'checkbox' | 'switch'
		/**
		 * Signale les erreurs du champ : le message sous la case et le cadre rouge. À couper quand
		 * le parent rend lui-même le message, par exemple un avertissement à confirmer.
		 */
		issues?: boolean
	} & InputProps = $props()

	let isChecked = $derived(field?.value() ?? checked)
</script>

<div>
	<label
		class={[
			'input block not-disabled:cursor-pointer not-disabled:hover:bg-base-200',
			'group h-auto min-h-10 w-full',
			issues && 'with-issues',
			klass
		]}
	>
		<!-- `.input` de daisyUI pose `white-space: nowrap`: sans `text-wrap`, un libellé un peu
		     long déborde de la ligne au lieu de passer à la suivante. La hauteur suit donc le
		     contenu, `--size` n'étant plus qu'un plancher. -->
		<div class="flex min-h-(--size) items-center gap-2 py-1.5">
			<div class="grow text-wrap">{label}</div>
			{@render labelAppend?.()}
			{#if field}
				<!-- `as('checkbox')` sans valeur pose `checked: undefined`: la case d'un champ
				     déjà à `true` partirait décochée, alors que la coche dessinée, elle, suit
				     `checked`. Les deux ne se contredisent que si l'état initial n'est pas transmis. -->
				{#if checked === undefined}
					<input {...field.as('checkbox')} class={['peer w-0']} {disabled} {...props} />
				{:else}
					<input {...field.as('checkbox', checked)} class={['peer w-0']} {disabled} {...props} />
				{/if}
			{:else}
				<input type="checkbox" class={['peer w-0']} bind:checked {disabled} {...props} />
			{/if}
			{#if variant === 'checkbox'}
				{@render variantCheckbox()}
			{:else}
				{@render variantSwitch()}
			{/if}
		</div>
		{#if hint}
			<div
				class={[
					'-translate-y-2.5 text-xs text-wrap opacity-70',
					variant === 'checkbox' ? 'pr-8' : 'pr-10'
				]}
			>
				{hint}
			</div>
		{/if}
	</label>
	{#if field && (disabled || !isChecked)}
		<!-- Une case décochée ne transmet rien: sans ce relais, le serveur ne distinguerait pas
		     « décochée » de « champ non rendu », et une valeur ne pourrait jamais repasser à faux.
		     Désactivée, cochée ou non, elle ne transmet rien non plus: le relais porte alors sa
		     valeur, comme le champ caché d'un `InputSelect` désactivé. Il porte la clé de la case,
		     d'où l'exclusion mutuelle — SvelteKit refuse un formulaire où une clé apparaît deux
		     fois ; une case désactivée n'y entre pas. -->
		<input {...disabled && isChecked ? field.as('hidden', true) : field.as('hidden', false)} />
	{/if}
	{#if issues}<Issues {field} />{/if}
</div>

{#snippet variantCheckbox()}
	<div class={['mark squircle', 'h-5 w-5 outline', 'bg-base-100']}>
		<div
			class={[
				'squircle',
				'grid h-5 w-5 place-content-center',
				'bg-base-content',
				'ease scale-0 opacity-0',
				isChecked && 'scale-[80%] opacity-100'
			]}
		>
			<CheckIcon size={18} class={['stroke-base-100']} strokeWidth={4} />
		</div>
	</div>
{/snippet}

{#snippet variantSwitch()}
	<div class={['mark h-5 w-9 rounded-full bg-base-100 p-1 outline-1']}>
		<div
			class={[
				'grid h-3 w-3 place-content-center rounded-full bg-base-100 outline-1',
				'ease translate-x-0',
				isChecked ? 'translate-x-4 bg-base-content' : 'opacity-100'
			]}
		>
			<CheckIcon size={11} class={['stroke-base-100']} strokeWidth={4} />
		</div>
	</div>
{/snippet}

<style>
	.ease {
		transition-property: translate background-color opacity;
		transition-timing-function: cubic-bezier(0.275, 0.485, 0.515, 1.45);
		transition-duration: 200ms;
	}

	label.with-issues:has(input[aria-invalid='true']) {
		--input-color: var(--color-error);
	}
	/* La case est imbriquée dans un `div`: le style désactivé de daisyUI, qui ne vise qu'un
	   `input` enfant direct de `.input`, passe à côté. Reproduit ici, et la coche s'estompe. */
	label:has(input:disabled) {
		cursor: not-allowed;
		background-color: var(--color-base-200);
		border-color: var(--color-base-200);
		box-shadow: none;
		color: color-mix(in oklab, var(--color-base-content) 40%, transparent);
	}
	label:has(input:disabled) .mark {
		opacity: 0.4;
	}
</style>
