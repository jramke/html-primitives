// Joins the paint fragments a page needs into one classic script. No DOM: it runs on the server.

import type { HydrationData } from '../core/store';

/** Code that sets `m[id]` or returns a paint function, after the chunks of its `deps`. */
export interface PaintFragment {
    code: string;
    deps: number[];
}

/**
 * Paint code cut into fragments that share one scope: the package's own in
 * `@croquis/ui/paint/fragments.json`, yours from `buildPaintFragments()`. A collector of any language
 * joins the ones a page needs, each once, see `composePaint()`.
 */
export interface PaintFragments {
    /** The chunk of the runtime, and the name of its `start(paints)` there: only in the package's. */
    runtime?: { chunk: number; start: string };
    /** Code several paint functions share, by id. */
    chunks: Record<string, PaintFragment>;
    /**
     * The paint function of each component, and its `browser` step alone, for a page whose
     * instances of it the server rendered with state.
     */
    components: Record<string, PaintFragment & { browser?: PaintFragment }>;
}

/** What the paint step does for a page: paint these components, only measure those. */
export interface PaintPlan {
    /** The components with an instance rendered without state. */
    paint: string[];
    /** The components rendered with state that measure in the browser, such as a tab indicator. */
    browser: string[];
}

/**
 * One classic script that paints the components of `plan`: the runtime, every chunk the components
 * share once, and their paint functions. Empty when there is nothing to paint. Inline it in the
 * head, after the hydration data, with the `nonce` of your CSP if you have one.
 *
 * A name with a namespace, `ui:tabs`, gets the paint function of its path, `tabs`: a component of
 * a collection of your own that is named like one of the package paints as it, so name one that
 * is something else differently. With several sets of fragments, the package's and yours, a
 * component takes its paint function from the last set that has one.
 *
 * @param fragments - The contents of `@croquis/ui/paint/fragments.json`, or that and the fragments
 *   of your own components: `[packageFragments, yourFragments]`.
 * @param plan - The camelCase names of the components, e.g. `datePicker`, see `paintPlan()`.
 */
export function composePaint(
    fragments: PaintFragments | PaintFragments[],
    plan: PaintPlan
): string {
    const sets = Array.isArray(fragments) ? fragments : [fragments];
    // `ui:tabs`, a component of a collection, paints as the Tabs of the package
    const fragmentOf = (name: string) => {
        const path = name.slice(name.indexOf(':') + 1);
        for (let set = sets.length - 1; set >= 0; set--) {
            if (Object.hasOwn(sets[set].components, path)) {
                return { set, fragment: sets[set].components[path] };
            }
        }
        return undefined;
    };
    const full = new Set(plan.paint.filter(name => fragmentOf(name)));
    const measured = plan.browser.filter(
        name => !full.has(name) && fragmentOf(name)?.fragment.browser
    );
    const used = [
        ...[...full].map(name => [name, fragmentOf(name)!] as const),
        ...measured.map(name => {
            const { set, fragment } = fragmentOf(name)!;
            return [name, { set, fragment: fragment.browser! }] as const;
        }),
    ].sort(([a], [b]) => a.localeCompare(b));
    if (used.length === 0) return '';

    const owner = sets.findIndex(set => set.runtime);
    if (owner === -1)
        throw new Error(
            "[croquis] composePaint(): no fragments with the runtime, pass the package's."
        );
    const { chunk, start } = sets[owner].runtime!;
    // each set in a scope of its own, `m` its chunks; the paint functions gather in `p`
    const scopeOf = (index: number) => {
        const set = sets[index];
        const chunks: string[] = [];
        const seen = new Set<number>();
        const add = (id: number) => {
            if (seen.has(id)) return;
            seen.add(id);
            set.chunks[id].deps.forEach(add);
            chunks.push(set.chunks[id].code);
        };
        if (index === owner) add(chunk);
        const own = used.filter(([, found]) => found.set === index);
        for (const [, { fragment }] of own) fragment.deps.forEach(add);
        const paints = own
            .map(
                ([name, { fragment }]) =>
                    `${/^\w+$/.test(name) ? name : JSON.stringify(name)}:${fragment.code}`
            )
            .join(',');
        return { chunks: chunks.join(''), paints };
    };
    const main = scopeOf(owner);
    let code = `(()=>{"use strict";let m=[];${main.chunks}let p={${main.paints}};`;
    sets.forEach((_, index) => {
        if (index === owner || !used.some(([, found]) => found.set === index)) return;
        const scope = scopeOf(index);
        code += `(m=>{${scope.chunks}Object.assign(p,{${scope.paints}})})([]);`;
    });
    code += `m[${chunk}].${start}(p)})()`;
    // in a string of the code, `<\/script` is the same text and cannot end the script element
    return code.replaceAll('</script', '<\\/script');
}

/** The plan of a page from its hydration data: what to paint and what only to measure. */
export function paintPlan(data: HydrationData): PaintPlan {
    const plan: PaintPlan = { paint: [], browser: [] };
    for (const [name, instances] of Object.entries(data.components)) {
        const entries = Object.values(instances).filter(entry => !entry.stencil);
        if (entries.some(entry => !entry.ssr)) plan.paint.push(name);
        else if (entries.length) plan.browser.push(name);
    }
    return plan;
}
