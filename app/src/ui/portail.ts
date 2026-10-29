/** Action Svelte : monte l'élément dans <body> pour qu'une feuille reste collée à l'écran, quelle que soit la page qui la porte. */
export function portal(node: HTMLElement) { document.body.appendChild(node); return { destroy() { node.remove(); } }; }
