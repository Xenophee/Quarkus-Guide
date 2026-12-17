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
const plainText = (node: RootContent): string => node.type === 'text' ? node.value : 'children' in node ? node.children.map(plainText).join('') : '';
const icon = (markup: string) => fromHtml(markup, { fragment: true }).children[0] as Element;
const child = (node: Element, name: string) => node.children.find(n => has(n, name)) as Element | undefined;
const descendant = (node: Element, predicate: (node: Element) => boolean): Element | undefined => {
    if (predicate(node)) return node;
    for (const n of node.children) if (n.type === 'element') {
        const found = descendant(n, predicate);
        if (found) return found;
    }
};

/** Use real metadata only; unknown formats retain the approved generic file. */
function fileSymbol(name = '', language = ''): string {
    const format = (name.trim().split('.').pop() || language).toLowerCase();
    if (format === 'java' || language === 'java') return svg.javaIcon;
    if (['xml', 'svg', 'xhtml'].includes(format) || language === 'xml') return svg.xmlIcon;
    if (['html', 'htm', 'qute'].includes(format) || language === 'html') return svg.markupIcon;
    if (['sh', 'bash', 'shell', 'shellscript', 'console', 'powershell', 'gradle'].includes(format) || ['bash', 'shell', 'sh'].includes(language)) return svg.terminalIcon;
    return svg.fileIcon;
}

/** Adapt native server HTML for Markdown and MDX, preserving code payloads,
 * syntax and marker nodes, details/summary and the native copy handler. */
export function decoratePedagogy(html: string): string {
    const root = fromHtml(html, { fragment: true });
    function unwrapIntent(nodes: RootContent[]): RootContent[] {
        return nodes.flatMap(n => {
            if (n.type !== 'element' || n.properties.dataAsideIntent !== 'positive') return [n];
            const aside = descendant(n, x => has(x, 'starlight-aside'));
            if (!aside) return [n];
            aside.properties.dataIntent = 'positive';
            return n.children;
        });
    }
    function decorate(node: RootContent) {
        if (node.type !== 'element') return;
        // The optional local Aside adapter declares an intent without changing
        // Starlight's types or inferring semantics from translated visible text.
        node.children = unwrapIntent(node.children) as ElementContent[];
        node.children.forEach(decorate);
        if (has(node, 'starlight-aside')) {
            const title = child(node, 'starlight-aside__title');
            const content = child(node, 'starlight-aside__content');
            if (!title || !content) return;
            const variant = classes(node).find(c => c.startsWith('starlight-aside--'))?.split('--')[1] ?? 'note';
            const positive = node.properties.dataIntent === 'positive';
            const dials = { note: svg.dialInformative, tip: positive ? svg.dialPositive : svg.dialTip, caution: svg.dialCaution, danger: svg.dialCritical };
            const nativeIcon = child(title, 'starlight-aside__icon');
            let dial = icon(dials[variant as keyof typeof dials] ?? svg.dialInformative);
            const nativeSymbol = nativeIcon ? toHtml({ type: 'root', children: nativeIcon.children }) : '';
            const isLock = nativeSymbol === svg.nativeAsideSymbols.lock;
            if (isLock) dial = icon(svg.dialLock);
            // Explicit custom icons keep their own central paths. Defaults use
            // the six exact reference symbols, including the barred circle.
            if (nativeIcon && !isLock && nativeSymbol !== svg.nativeAsideSymbols[variant]) {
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
            node.properties.dataIntent = positive ? 'positive' : ({ note: 'informative', tip: 'tip', caution: 'caution', danger: 'critical' } as Record<string, string>)[variant];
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
            header.children.unshift(element('span', 'plate-mark', [icon(fileSymbol(title ? plainText(title) : '', String(pre.properties.dataLanguage ?? '')))]));
            // One-line snippets never reserve a number gutter. Multiline EC
            // payloads keep their native line nodes, indents and markers.
            const code = pre.children.find(n => n.type === 'element' && n.tagName === 'code') as Element | undefined;
            let lineCount = 0;
            const countLines = (n: RootContent) => { if (n.type === 'element') { if (has(n, 'ec-line')) lineCount++; n.children.forEach(countLines); } };
            if (code) countLines(code);
            if (lineCount === 1) node.properties.dataUnnumbered = true;
            if (!title) header.children.push(filler);
            const language = pre.properties.dataLanguage;
            if (typeof language === 'string' && !['text', 'plaintext'].includes(language)) {
                header.children.push(element('span', 'language', [text(language.toUpperCase())]));
            }
            const copy = child(node, 'copy');
            const button = copy?.children.find(n => n.type === 'element' && n.tagName === 'button') as Element | undefined;
            if (copy && button) {
                button.properties.className = [...classes(button), 'copy-button'];
                button.properties.ariaLabel = button.properties.title || 'Copier le code';
                delete button.properties.title;
                const feedback = element('span', 'copy-feedback', [text('Copié')]); feedback.properties.ariaHidden = 'true';
                const label = element('span', 'copy-label', [text('Copier')]); label.properties.ariaHidden = 'true';
                button.children = [element('span', 'copy-shape', [element('span', 'copy-default', [icon(svg.copyIcon), label]), element('span', 'copy-success', [icon(svg.checkIcon)]), feedback])];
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
                    n.children = [...(folder ? [icon(svg.treeChevron), icon(svg.folderOpen), icon(svg.folderClosed)] : [icon(fileSymbol(plainText(name)))]), ...n.children.filter(c => !(c.type === 'element' && c.tagName === 'svg'))];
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
        if (has(node, 'card') && node.tagName === 'article') {
            const title = child(node, 'title'), body = child(node, 'body');
            if (!title || !body) return;
            const original = title.children.find(n => n.type === 'element' && n.tagName === 'svg') as Element | undefined;
            // The gear is the native setting icon. Other explicitly requested
            // card pictograms keep their meaning and paths.
            const setting = original && toHtml({ type: 'root', children: original.children }) === svg.nativeSettingSymbol;
            const mark = element('span', 'module-icon grid w-14 shrink-0 self-stretch place-items-center border-r border-line-subtle', original ? [setting ? icon(svg.moduleIcon) : original] : []);
            mark.properties.ariaHidden = 'true';
            const label = element('span', 'module-title py-[14px]', title.children.filter(n => n !== original));
            const leader = element('span', 'module-leader min-w-3 flex-1'); leader.properties.ariaHidden = 'true';
            title.properties.className = ['module-head', 'flex', 'items-center', 'gap-[15px]', 'min-h-[67px]', 'pr-4', 'bg-surface-brand', 'text-on-brand', 'border-b-2', 'border-accent'];
            title.properties.dataColorContext = 'brand';
            title.children = [mark, label, leader];
            body.properties.className = [...classes(body), 'module-body', 'px-5', 'pt-[18px]', 'pb-5', 'max-[450px]:p-[14px]'];
            node.properties.className = [...classes(node), 'module'];
        }
        // Retain every table/th/td and its attributes. Only add an accessible
        // local scrolling region, activated by overflow detection on the client.
        node.children = node.children.map(n => {
            if (n.type !== 'element' || n.tagName !== 'table') return n;
            return element('div', 'table-scroll matrix-a overflow-x-auto border border-line-subtle', [n]);
        });
    }
    root.children = unwrapIntent(root.children);
    root.children.forEach(decorate);
    root.children = root.children.map(n => n.type === 'element' && n.tagName === 'table'
        ? element('div', 'table-scroll matrix-a overflow-x-auto border border-line-subtle', [n]) : n);
    return toHtml(root);
}
