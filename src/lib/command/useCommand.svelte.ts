import { createAttachmentKey } from 'svelte/attachments'
import { on } from 'svelte/events'

type CommandOptions = {
	isEnable?: () => boolean
	/**
	 * Les items sont en train de changer (une recherche qui charge): Entrée attend qu'ils soient
	 * là pour choisir, au lieu de choisir dans une liste vide ou périmée.
	 */
	isPending?: () => boolean
	onSelect?: (index: number) => unknown
	onFocus?: (index: number) => unknown
	hotKey?: string
	selectOnClick?: boolean
}

export function useCommand({
	onSelect,
	onFocus,
	isEnable = () => true,
	isPending = () => false,
	hotKey,
	selectOnClick = true
}: CommandOptions = {}) {
	let focusIndex = $state(0)
	let selectedIndex = $state(-1)
	let triggerElement = $state<HTMLElement>()
	const items: HTMLElement[] = []
	// Une Entrée tapée pendant que les items chargent: elle choisit dès qu'ils sont là.
	let isSelectDeferred = $state(false)

	function select() {
		onSelect?.(focusIndex)
		selectedIndex = focusIndex
	}

	$effect(() => {
		if (!isSelectDeferred || isPending()) return
		isSelectDeferred = false
		// Refermé entre-temps (Échap, un clic ailleurs): l'Entrée ne vaut plus.
		if (isEnable()) select()
	})

	function onKeydown(event: KeyboardEvent) {
		if (!isEnable()) return
		if (event.key === 'Enter') {
			event.preventDefault()
			if (isPending()) isSelectDeferred = true
			else select()
			return
		}
		if (event.key === 'ArrowUp') {
			event.preventDefault()
			focusIndex--
			if (focusIndex < 0) focusIndex = items.length - 1
			onFocus?.(focusIndex)
			scrollFocusIntoView()
			return
		}
		if (event.key === 'ArrowDown') {
			event.preventDefault()
			focusIndex++
			if (focusIndex > items.length - 1) focusIndex = 0
			onFocus?.(focusIndex)
			scrollFocusIntoView()
			return
		}
	}

	function scrollFocusIntoView() {
		items.at(focusIndex)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
	}

	async function handleHotKey(event: KeyboardEvent) {
		const { metaKey, ctrlKey, key } = event
		if ((metaKey || ctrlKey) && key === hotKey) {
			event.preventDefault()
			focusTrigger()
			return
		}
	}

	function focusTrigger() {
		if (
			triggerElement instanceof HTMLInputElement ||
			triggerElement instanceof HTMLTextAreaElement
		) {
			triggerElement.select()
		}
	}

	return {
		get focusIndex() {
			return focusIndex
		},
		/** Replace le curseur, sur un nouveau jeu d'items par exemple. */
		set focusIndex(index: number) {
			focusIndex = index
		},
		get selectedIndex() {
			return selectedIndex
		},
		set selectedIndex(index: number) {
			selectedIndex = index
		},
		trigger: {
			[createAttachmentKey()]: (node: HTMLElement) => {
				triggerElement = node
				const cleanups: (() => void)[] = []
				cleanups.push(on(node, 'keydown', onKeydown))
				if (hotKey) cleanups.push(on(window, 'keydown', handleHotKey))
				return () => {
					for (const cleanup of cleanups) cleanup()
				}
			}
		},
		focusTrigger,
		/**
		 * Le dégagement du défilement appartient à l'appelant: `scroll-mt-*` / `scroll-mb-*`
		 * sur l'item, puisque lui seul connaît la hauteur de son en-tête collant.
		 */
		item: (index: number) => ({
			[createAttachmentKey()]: (node: HTMLElement) => {
				if (!items.includes(node)) items.splice(index, 0, node)
				const cleanup = on(node, 'click', (event) => {
					if (!selectOnClick) {
						focusIndex = items.indexOf(node)
						return
					}
					focusIndex = selectedIndex = items.indexOf(node)
					// Un lien navigue par son `href`, modificateurs compris (cmd+clic, nouvel
					// onglet): le clic ne fait que poser le curseur. `onSelect` reste la voie du
					// clavier, et celle d'un clic dont le lien a été annulé.
					if (node instanceof HTMLAnchorElement && node.href && !event.defaultPrevented) return
					onSelect?.(selectedIndex)
				})
				return () => {
					cleanup()
					const i = items.indexOf(node)
					if (i === -1) return
					items.splice(i, 1)
					// Le curseur reste sur un item qui existe : quand des items partent (un filtre), il
					// revient dans les bornes, à 0 si plus rien ne reste.
					if (focusIndex > items.length - 1) focusIndex = Math.max(items.length - 1, 0)
				}
			}
		})
	}
}
