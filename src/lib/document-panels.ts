/** Coordinate Starlight's native popover/details, including their exit transition.
 * Native activation, navigation, current-section tracking and Pagefind remain owners. */
export function enhanceDocumentPanels({ pane, toc, nav, veil }: {
    pane: HTMLElement | null;
    toc: HTMLDetailsElement | null | undefined;
    nav: HTMLElement | null | undefined;
    veil: HTMLButtonElement;
}) {
    const header = document.querySelector<HTMLElement>('.page > header');
    const main = document.querySelector<HTMLElement>('main');
    const menuButton = document.querySelector<HTMLButtonElement>('.sl-menu-button');
    const summary = toc?.querySelector('summary');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let active: HTMLElement | null = null;
    let closing: HTMLElement | null = null;
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    let focusAfterClose: HTMLElement | null = null;
    let returnFocus = true;
    const menuOpen = () => !!pane?.matches(':popover-open');
    const opened = () => menuOpen() ? pane : toc?.open ? nav! : null;
    function sync() {
        active = opened() ?? closing;
        if (main) main.inert = !!active;
        if (header) header.inert = !!active;
        if (pane) pane.inert = active === nav;
        document.body.classList.toggle('qo-panel-open', !!active);
        // The menu uses the native top-layer backdrop. The TOC shares this veil.
        veil.hidden = false;
        veil.classList.toggle('is-open', !!toc?.open && !menuOpen());
        for (const el of [pane, nav]) if (el) {
            if (el === active) {
                el.setAttribute('role', 'dialog');
                el.setAttribute('aria-modal', 'true');
                el.setAttribute('aria-label', el === pane ? 'Navigation documentaire' : 'Sur cette page');
            } else {
                el.removeAttribute('role'); el.removeAttribute('aria-modal');
            }
        }
        menuButton?.setAttribute('aria-expanded', String(menuOpen()));
    }
    function finish() {
        clearTimeout(releaseTimer);
        closing = null;
        toc?.removeAttribute('data-panel-closing');
        sync();
        if (!active) focusAfterClose?.focus();
        focusAfterClose = null;
        returnFocus = true;
    }
    function changed(previous: HTMLElement | null) {
        clearTimeout(releaseTimer);
        if (opened()) {
            closing = null;
            focusAfterClose = null;
            toc?.removeAttribute('data-panel-closing');
            sync();
        } else if (previous) {
            closing = previous;
            if (previous === nav) toc?.setAttribute('data-panel-closing', '');
            focusAfterClose = returnFocus ? previous === pane ? menuButton : summary ?? null : null;
            sync();
            releaseTimer = setTimeout(finish, reduced.matches ? 0 : 240);
        } else sync();
    }
    function close(restore = true, immediate = false) {
        returnFocus = restore;
        const previous = active;
        if (menuOpen()) pane!.hidePopover();
        if (toc) toc.open = false;
        changed(previous);
        if (immediate) finish();
    }
    pane?.addEventListener('toggle', () => {
        const previous = active;
        if (menuOpen()) {
            if (toc) toc.open = false;
            changed(previous);
            pane.querySelector<HTMLElement>('button,a,summary')?.focus();
        } else changed(previous);
    });
    toc?.addEventListener('toggle', () => {
        const previous = active;
        if (toc.open && menuOpen()) pane!.hidePopover();
        changed(previous);
        if (toc.open) nav?.querySelector<HTMLButtonElement>('.qo-toc-panel-title button')?.focus();
    });
    nav?.querySelector('.qo-toc-panel-title button')?.addEventListener('click', () => close());
    veil.addEventListener('click', () => close());
    document.addEventListener('keydown', event => {
        // Release inert synchronously so native Pagefind can receive focus.
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { close(false, true); return; }
        if (!active) return;
        if (event.key === 'Escape') { event.preventDefault(); close(); }
        if (event.key === 'Tab') {
            const nodes = [...active.querySelectorAll<HTMLElement>('a,button,summary,select,[tabindex="0"]')].filter(e => e.getClientRects().length && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden');
            const first = nodes[0], last = nodes.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
    }, true);
    document.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('button[data-open-modal]')) close(false, true);
        if (event.target.closest('#starlight__sidebar a,mobile-starlight-toc a')) close(false);
    }, true);
    for (const breakpoint of ['(min-width:50rem)', '(min-width:72rem)']) {
        matchMedia(breakpoint).addEventListener('change', () => close(false, true));
    }
    reduced.addEventListener('change', () => { if (closing) finish(); });
    sync();
}
