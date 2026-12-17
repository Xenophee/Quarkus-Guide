/** The native sidebar popover is modal; the native TOC details is a disclosure.
 * Starlight owns TOC toggling, outside/link clicks, Escape and current-section tracking. */
export function enhanceDocumentPanels({ pane, toc }: {
    pane: HTMLElement | null;
    toc: HTMLDetailsElement | null | undefined;
}) {
    const header = document.querySelector<HTMLElement>('.page > header');
    const main = document.querySelector<HTMLElement>('main');
    const menuButton = document.querySelector<HTMLButtonElement>('.sl-menu-button');
    const dropdown = toc?.querySelector<HTMLElement>('.dropdown');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let active = false;
    let closing = false;
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    let focusAfterClose = false;
    let returnFocus = true;
    const menuOpen = () => !!pane?.matches(':popover-open');

    // Keep fading closed content renderable, but never keyboard-operable.
    function syncToc() { if (dropdown) dropdown.inert = !toc?.open; }
    function closeToc() { if (toc) toc.open = false; syncToc(); }
    toc?.addEventListener('toggle', syncToc);
    syncToc();

    function syncDrawer() {
        active = menuOpen() || closing;
        if (main) main.inert = active;
        if (header) header.inert = active;
        document.body.classList.toggle('qo-panel-open', active);
        if (pane) {
            if (active) {
                pane.setAttribute('role', 'dialog');
                pane.setAttribute('aria-modal', 'true');
                pane.setAttribute('aria-label', 'Navigation documentaire');
            } else {
                pane.removeAttribute('role'); pane.removeAttribute('aria-modal');
            }
        }
        menuButton?.setAttribute('aria-expanded', String(menuOpen()));
    }
    function finishDrawer() {
        clearTimeout(releaseTimer);
        closing = false;
        syncDrawer();
        if (!active && focusAfterClose) menuButton?.focus();
        focusAfterClose = false;
        returnFocus = true;
    }
    function changed(previous: boolean) {
        clearTimeout(releaseTimer);
        if (menuOpen()) {
            closing = false;
            focusAfterClose = false;
            syncDrawer();
        } else if (previous) {
            closing = true;
            focusAfterClose = returnFocus;
            syncDrawer();
            releaseTimer = setTimeout(finishDrawer, reduced.matches ? 0 : 240);
        } else syncDrawer();
    }
    function closeDrawer(restore = true, immediate = false) {
        returnFocus = restore;
        const previous = active;
        if (menuOpen()) pane!.hidePopover();
        changed(previous);
        if (immediate) finishDrawer();
    }
    pane?.addEventListener('toggle', () => {
        const previous = active;
        if (menuOpen()) {
            closeToc();
            changed(previous);
            pane.querySelector<HTMLElement>('button,a,summary')?.focus();
        } else changed(previous);
    });
    document.addEventListener('keydown', event => {
        // Release modal inert synchronously before the native search handler.
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            closeToc(); closeDrawer(false, true); return;
        }
        // TOC keyboard handling belongs to Starlight. No Tab loop or Escape
        // interception here unless the modal drawer actually owns the event.
        if (!active) return;
        if (event.key === 'Escape') { event.preventDefault(); closeDrawer(); }
        if (event.key === 'Tab' && pane) {
            const nodes = [...pane.querySelectorAll<HTMLElement>('a,button,summary,select,[tabindex="0"]')].filter(e => e.getClientRects().length && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden');
            const first = nodes[0], last = nodes.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
    }, true);
    document.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('button[data-open-modal]')) { closeToc(); closeDrawer(false, true); }
        if (event.target.closest('.sl-menu-button')) closeToc();
        if (event.target.closest('#starlight__sidebar a')) closeDrawer(false);
    }, true);
    for (const breakpoint of ['(min-width:50rem)', '(min-width:72rem)']) {
        matchMedia(breakpoint).addEventListener('change', () => { closeToc(); closeDrawer(false, true); });
    }
    reduced.addEventListener('change', () => { if (closing) finishDrawer(); });
    syncDrawer();
}
