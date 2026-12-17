export type EditorialLevel = 'fundamental' | 'intermediate' | 'advanced';
export interface EditorialEntry {
    id: string;
    data: {
        title: string;
        draft?: boolean;
        lead?: string;
        level?: EditorialLevel;
        prerequisites?: string[];
    };
}
export const levelLabels: Record<EditorialLevel, string> = {
    fundamental: 'Fondamental', intermediate: 'Intermédiaire', advanced: 'Avancé',
};

/** Fail the build with an actionable dependency path; no implicit defaults. */
export function validateEditorialGraph(entries: EditorialEntry[]): Map<string, EditorialEntry> {
    const published = new Map(entries.filter(e => !e.data.draft && !e.id.split('/').some(s => s.startsWith('_'))).map(e => [e.id, e]));
    const visited = new Set<string>();
    function visit(id: string, trail: string[]) {
        if (trail.includes(id)) throw new Error(`Prérequis cycliques : ${[...trail, id].join(' → ')}`);
        if (visited.has(id)) return;
        const entry = published.get(id)!;
        const links = entry.data.prerequisites ?? [];
        if (new Set(links).size !== links.length) throw new Error(`Prérequis en double dans « ${id} ».`);
        for (const target of links) {
            if (!/^[^/\s]+(?:\/[^/\s]+)*$/.test(target) || !published.has(target) || ['index', '404'].includes(target)) {
                throw new Error(`Prérequis invalide « ${target} » dans « ${id} » : article publié introuvable.`);
            }
            if (target === id) throw new Error(`Auto-référence de prérequis dans « ${id} ».`);
            visit(target, [...trail, id]);
        }
        visited.add(id);
    }
    for (const id of published.keys()) visit(id, []);
    return published;
}

/** Same index/base/trailing-slash convention as Starlight. Collection IDs already
 * include the loader's slug overrides, including published entries outside the menu. */
export function editorialHref(id: string, base: string, trailingSlash = 'ignore'): string {
    const slug = id === 'index' ? '' : id.replace(/\/index$/, '');
    const prefix = base.replace(/\/$/, '');
    return `${prefix}/${slug}${slug && trailingSlash !== 'never' ? '/' : ''}`.normalize();
}

export interface EditorialSidebarEntry {
    type: 'link' | 'group'; label: string; href?: string; entries?: EditorialSidebarEntry[];
}
export function editorialNavigation(entries: EditorialSidebarEntry[], href: string): { group?: string; href?: string } {
    for (const entry of entries) {
        if (entry.type === 'group') {
            if (entry.entries?.some(e => e.type === 'link' && e.href === href)) return { group: entry.label };
            const nested = editorialNavigation(entry.entries ?? [], href);
            if (nested.group) return nested;
        }
    }
    return {};
}
