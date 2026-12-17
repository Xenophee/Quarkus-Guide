import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import type { Element, ElementContent, RootContent } from 'hast';
import * as svg from './pedagogy-svg';

const classes = (node: Element) => (node.properties.className ?? []) as string[];
const has = (node: RootContent, name: string): boolean => node.type === 'element' && classes(node).includes(name);
const element = (tagName: string, className: string, children: ElementContent[] = []): Element => ({
    type: 'element', tagName, properties: { className: className.split(' ').filter(Boolean) }, children,
});
const text = (value: string): ElementContent => ({ type: 'text', value });
const icon = (markup: string) => fromHtml(markup, { fragment: true }).children[0] as Element;
const child = (node: Element, name: string) => node.children.find(n => has(n, name)) as Element | undefined;
const descendant = (node: Element, predicate: (node: Element) => boolean): Element | undefined => {
    if (predicate(node)) return node;
    for (const n of node.children) if (n.type === 'element') {
        const found = descendant(n, predicate);
        if (found) return found;
    }
};

/** Adapt native server HTML for Markdown and MDX, preserving code payloads,
 * syntax and marker nodes, details/summary and the native copy handler. */
export function decoratePedagogy(html: string): string {
    const root = fromHtml(html, { fragment: true });
    function decorate(node: RootContent) {
        if (node.type !== 'element') return;
        node.children.forEach(decorate);
        if (has(node, 'starlight-aside')) {
            const title = child(node, 'starlight-aside__title');
            const content = child(node, 'starlight-aside__content');
            if (!title || !content) return;
            const variant = classes(node).find(c => c.startsWith('starlight-aside--'))?.split('--')[1] ?? 'note';
            const dials = { note: svg.dialInformative, tip: svg.dialPositive, caution: svg.dialCaution, danger: svg.dialCritical };
            const nativeIcon = child(title, 'starlight-aside__icon');
            let dial = icon(dials[variant as keyof typeof dials] ?? svg.dialInformative);
            const nativeSymbol = nativeIcon ? toHtml({ type: 'root', children: nativeIcon.children }) : '';
            const isLock = nativeSymbol === svg.nativeAsideSymbols.lock;
            if (isLock) dial = icon(svg.dialCritical);
            // Explicit custom icons keep their own central paths. The lock uses
            // its exact approved version; other critical encarts retain error.
            if (nativeIcon && !isLock && (variant === 'danger' || nativeSymbol !== svg.nativeAsideSymbols[variant])) {
                dial.children = dial.children.slice(0, 6);
                nativeIcon.properties = { ...nativeIcon.properties, className: [], x: '20', y: '20', width: 24, height: 24 };
                dial.children.push(nativeIcon);
            }
            const label = element('strong', '', title.children.filter(n => n !== nativeIcon));
            const leader = element('span', 'alert-leader'); leader.properties.ariaHidden = 'true';
            const heading = element('div', 'alert-heading', [label, leader]); heading.properties.ariaHidden = 'true';
            const body = element('div', 'alert-body', [heading, content]);
            const symbol = element('div', 'alert-symbol', [dial]); symbol.properties.ariaHidden = 'true';
            node.properties.className = [...classes(node), 'alert'];
            node.properties.dataIntent = ({ note: 'informative', tip: 'positive', caution: 'caution', danger: 'critical' } as Record<string, string>)[variant];
            node.children = [symbol, body];
        }
        if (has(node, 'frame')) {
            const header = child(node, 'header');
            const pre = node.children.find(n => n.type === 'element' && n.tagName === 'pre') as Element | undefined;
            if (!header || !pre) return;
            node.properties.className = [...classes(node), 'code-plate'];
            header.properties.className = [...classes(header), 'plate-head'];
            const title = child(header, 'title');
            if (title) title.properties.className = [...classes(title), 'plate-title'];
            const filler = element('span', 'plate-title'); filler.properties.ariaHidden = 'true';
            header.children.unshift(element('span', 'plate-mark', [icon(svg.fileIcon)]));
            if (!title) header.children.push(filler);
            const language = pre.properties.dataLanguage;
            if (typeof language === 'string' && !['text', 'plaintext'].includes(language)) {
                header.children.push(element('span', 'language', [text(language.toUpperCase())]));
            }
            const copy = child(node, 'copy');
            const button = copy?.children.find(n => n.type === 'element' && n.tagName === 'button') as Element | undefined;
            if (copy && button) {
                button.properties.className = [...classes(button), 'copy-button'];
                button.properties.ariaLabel = button.properties.title;
                const feedback = element('span', 'copy-feedback', [text('Copié')]); feedback.properties.ariaHidden = 'true';
                button.children = [element('span', 'copy-default', [icon(svg.copyIcon)]), element('span', 'copy-success', [icon(svg.checkIcon)]), feedback];
                node.children = node.children.filter(n => n !== copy);
                header.children.push(copy);
            }
        }
        if (node.tagName === 'starlight-file-tree') {
            node.properties.className = [...classes(node), 'file-tree'];
            const list = node.children.find(n => n.type === 'element' && n.tagName === 'ul') as Element | undefined;
            if (!list) return;
            function treeEntries(n: Element) {
                if (has(n, 'tree-entry')) {
                    const name = n.children.find(c => c.type === 'element' && c.tagName === 'span') as Element | undefined;
                    if (!name) return;
                    const folder = n.properties.dataFolder === true;
                    // This leading wrapper contains only the former native icon/hint.
                    name.children = name.children.filter(c => !(c.type === 'element' && descendant(c, x => x.tagName === 'svg')));
                    n.children = [...(folder ? [icon(svg.treeChevron), icon(svg.folderOpen), icon(svg.folderClosed)] : [icon(svg.fileIcon)]), ...n.children];
                    if (!folder) n.properties.className = [...classes(n), 'tree-file'];
                    return;
                }
                for (const c of n.children) if (c.type === 'element') {
                    if (c.tagName === 'summary') {
                        const entry = descendant(c, x => has(x, 'tree-entry'));
                        if (entry) entry.properties.dataFolder = true;
                    }
                    treeEntries(c);
                }
            }
            treeEntries(list);
            list.properties.className = [...classes(list), 'tree-root'];
            node.children = [element('div', 'plate-head', [element('span', 'plate-mark', [icon(svg.treeIcon)]), element('span', 'plate-title', [text('Arborescence')])]), element('div', 'tree-scroll', [list])];
        }
    }
    root.children.forEach(decorate);
    return toHtml(root);
}
