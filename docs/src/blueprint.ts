// The plain HTML a template in another language writes for a demo, made from the HTML `ssr()` rendered:
// the markers of the parts, their keys, the first state and the hydration data. Everything else Zag
// writes itself when the component mounts, so it is left out.
import type { HydrationData } from '../../src/core/store';
import { SHOWN } from '../../src/core/first-paint-check';
import { markerPrefix, toKebabCase } from '../../src/core/kebab';

/** The keys of the parts of a component, `static keys` of its class: `data-<key>` tells them apart. */
export type Keys = Record<string, string[] | undefined>;

// what HTML needs in any case: what a part is, and what an input holds
const NATIVE = new Set([
    'type',
    'name',
    'value',
    'checked',
    'selected',
    'href',
    'data-placeholder',
]);
// elements that mean something without a marker; any other is unwrapped when it has none
const SEMANTIC = new Set(
    'a button input label select option textarea form ul ol li table thead tbody tr th td template img svg h1 h2 h3 h4 p'.split(
        ' '
    )
);
const VOID = new Set([
    'area',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'source',
    'wbr',
]);
const OFF = /^(false|closed|unchecked|idle)$/;

interface Element {
    tag: string;
    attrs: Array<[string, string | null]>;
    children: Node[];
}
type Node = Element | string;

function parse(html: string): Node[] {
    const root: Element = { tag: '', attrs: [], children: [] };
    const stack = [root];
    const clean = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '')
        .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/g, '<svg></svg>');
    const token =
        /<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+)/g;
    for (const [, close, open, rawAttrs, text] of clean.matchAll(token)) {
        const parent = stack.at(-1)!;
        if (text !== undefined) {
            const trimmed = text.replace(/\s+/g, ' ').trim();
            if (trimmed) parent.children.push(trimmed);
        } else if (close) {
            const at = stack.findLastIndex(el => el.tag === close);
            if (at > 0) stack.length = at;
        } else {
            const attrs: Element['attrs'] = [];
            for (const [, name, value] of (rawAttrs ?? '').matchAll(
                /([^\s=>/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g
            )) {
                attrs.push([name, value === undefined ? null : value.replace(/^["']|["']$/g, '')]);
            }
            const el: Element = { tag: open, attrs, children: [] };
            parent.children.push(el);
            if (!VOID.has(open)) stack.push(el);
        }
    }
    return root.children;
}

/** The instances of `data` as `[name, id]`, for the markers they own. */
function instancesOf(data: HydrationData): Array<[string, string]> {
    return Object.entries(data.components).flatMap(([name, entries]) =>
        Object.keys(entries).map(id => [name, id] as [string, string])
    );
}

function keep(
    el: Element,
    instances: Array<[string, string]>,
    keysOf: (component: string) => Keys | undefined
): Element['attrs'] {
    const kept: Element['attrs'] = [];
    const keys = new Set(['data-value', 'data-index']);
    for (const [name, value] of el.attrs) {
        for (const [component, id] of instances) {
            const prefix = markerPrefix(component);
            if (!name.startsWith(prefix) || value !== id) continue;
            const part = name
                .slice(prefix.length)
                .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
            const declared = keysOf(component.slice(component.indexOf(':') + 1));
            for (const key of declared?.[part] ?? []) keys.add(`data-${toKebabCase(key)}`);
        }
    }
    for (const [name, value] of el.attrs) {
        const marker = instances.some(
            ([component, id]) => name.startsWith(markerPrefix(component)) && value === id
        );
        const state = SHOWN.includes(name) && !(value !== null && OFF.test(value));
        if (
            marker ||
            state ||
            keys.has(name) ||
            NATIVE.has(name) ||
            name === 'data-template-part' ||
            name.startsWith('data-when-') ||
            (name === 'style' && /--[\w-]+\s*:/.test(value ?? ''))
        ) {
            kept.push([name, value]);
        }
    }
    return kept;
}

function print(
    nodes: Node[],
    instances: Array<[string, string]>,
    keysOf: (component: string) => Keys | undefined,
    depth: number
): string[] {
    const lines: string[] = [];
    const pad = '    '.repeat(depth);
    for (const node of nodes) {
        if (typeof node === 'string') {
            lines.push(pad + node);
            continue;
        }
        // once per name, and a boolean attribute bare: `hidden`, not `hidden="hidden"`
        const attrs = [...new Map(keep(node, instances, keysOf)).entries()];
        if (attrs.length === 0 && !SEMANTIC.has(node.tag)) {
            lines.push(...print(node.children, instances, keysOf, depth));
            continue;
        }
        const open = `<${node.tag}${attrs.map(([n, v]) => (v === null || v === '' || v === n ? ` ${n}` : ` ${n}="${v}"`)).join('')}>`;
        if (VOID.has(node.tag)) {
            lines.push(pad + open);
            continue;
        }
        const inner = print(node.children, instances, keysOf, depth + 1);
        const short =
            inner.length === 1 && !inner[0].trim().startsWith('<') && inner[0].length < 60;
        if (inner.length === 0) lines.push(`${pad}${open}</${node.tag}>`);
        else if (short) lines.push(`${pad}${open}${inner[0].trim()}</${node.tag}>`);
        else lines.push(pad + open, ...inner, `${pad}</${node.tag}>`);
    }
    return lines;
}

/**
 * The blueprint of a demo: its hydration data block and its markup, reduced to what a template writes.
 *
 * @param html - The HTML the demo rendered, its portals included.
 * @param data - The hydration data of the instances the demo rendered.
 * @param keysOf - The keys of a component, by its name.
 */
export function blueprint(
    html: string,
    data: HydrationData,
    keysOf: (component: string) => Keys | undefined
): string {
    const json = JSON.stringify(data, null, 4)
        .split('\n')
        .map(line => `    ${line}`)
        .join('\n');
    return [
        '<script type="application/json" data-html-primitives>',
        json,
        '</script>',
        '',
        ...print(parse(html), instancesOf(data), keysOf, 0),
    ].join('\n');
}
