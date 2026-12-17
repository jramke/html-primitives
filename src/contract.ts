// The contract of the components: what a template in any language writes for each of them, made from
// the classes themselves. `scripts/contract.mjs` writes it to `dist/contract.json` on every build.

import { createCollector, type Collector } from './core/collector';
import { OFF, SHOWN } from './core/first-paint-check';
import { markerPrefix, toKebabCase } from './core/kebab';
import type { Entry } from './core/repeat';
import type { ZagComponent } from './core/zag-component';

/**
 * An attribute of the first state: what a template writes while it is on. Without `value` and
 * `values` it is a bare attribute, `hidden`.
 */
export interface FirstStateAttribute {
    /** Its value while it is on: `aria-selected="true"`. */
    value?: string;
    /** Its values, for an attribute that has several: `data-state="optimal"` or `"suboptimal"`. */
    values?: string[];
    /** When Zag sets it, from Zag's docs where they have it. */
    description?: string;
}

/** What a template writes for one part. */
export interface PartContract {
    /** The marker, with the id of the instance as its value: `data-tabs-trigger`. */
    marker: string;
    /** The arguments written as `data-<key>`, which tell the elements of the part apart. */
    keys: string[];
    /**
     * The other arguments of an item, beyond its value, such as `disabled`: they go into the `items` of
     * the block, by the value. Only for a part with a value.
     */
    item?: string[];
    /** Whether the component writes a text into it. A template may write the same, or leave it to the browser. */
    text?: true;
    /**
     * The attributes of the first state the part can carry. A template writes the ones that are on,
     * and leaves out the ones that are off.
     */
    firstState: Record<string, FirstStateAttribute>;
}

/** What a template writes for one component. */
export interface ComponentContract {
    /**
     * The props that go into the hydration data, by name, with their type where Zag's docs have it.
     * Callbacks are left out: they are passed in the browser.
     */
    props?: Record<string, string>;
    /** The part a surrounding Field labels and describes. */
    control?: string;
    /**
     * The parts the browser can clone from a `<template>` of the part, for the entries the markup does
     * not have, see Derived markup in the docs.
     */
    templates?: string[];
    parts: Record<string, PartContract>;
}

/** A component class, from `defineComponent()` or a `ZagComponent` of your own. */
export type ComponentClass = (new (props: any) => ZagComponent<any, any>) &
    Pick<
        typeof ZagComponent,
        'componentName' | 'zag' | 'keys' | 'texts' | 'lists' | 'control' | 'templates'
    > & { ssr: (collector: Collector, props: never) => unknown };

/** What the docs of a Zag package say about a component. */
export interface ZagDocs {
    /** When Zag sets an attribute of a part. */
    attribute?(part: string, attr: string): string | undefined;
    /** The types of the props, by name. */
    props?(): Record<string, string> | undefined;
}

// the types as the hydration data carries them: a collection as its wire shape, a date as an ISO
// string, a color as a CSS color
const WIRE: Array<[RegExp, string]> = [
    [/^ListCollection<T>$/, 'CollectionWire'],
    [/\bDateValue\b/g, 'string'],
    [/^Color$/, 'string'],
];
const wire = (type: string) =>
    WIRE.reduce((t, [pattern, replacement]) => t.replace(pattern, replacement), type);

// a callback or a function of the DOM, which the hydration data cannot carry
const isFunction = (name: string, type = '') =>
    /^(on|get)[A-Z]/.test(name) || type.includes('=>') || type.includes('VoidFunction');

const RESERVED = new Set(['id', 'api', 'field', 'text', 'template', 'part']);
const FLAGS = [
    'open',
    'defaultOpen',
    'checked',
    'defaultChecked',
    'pressed',
    'defaultPressed',
    'disabled',
    'invalid',
    'readOnly',
    'required',
];
// a value in every shape a machine takes one, a list first: `'a'` is in `['a']` and in `'a'`. The
// ones a machine rejects throw and are skipped
const VALUES: unknown[] = [['a'], 'a', ['2026-12-24'], [50], 50, 2, true];
const ITEMS = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
];
// when an attribute is on, where neither the states nor Zag's docs tell
const GENERIC: Record<string, string> = {
    hidden: 'When it does not show',
    disabled: 'When disabled',
    'aria-selected': 'When selected',
    'aria-expanded': 'When open',
    'aria-checked': 'When checked, "mixed" when indeterminate',
    'aria-pressed': 'When pressed',
    'aria-current': 'When current',
    'data-disabled': 'When disabled',
    'data-invalid': 'When invalid',
    'data-readonly': 'When read-only',
    'data-required': 'When required',
    'data-selected': 'When selected',
    'data-checked': 'When checked',
    'data-pressed': 'When pressed',
    'data-highlighted': 'When highlighted',
};

// Zag's "Present when disabled" as "When disabled"; a list of values says no when
const asCondition = (description?: string) =>
    !description || description.startsWith('"')
        ? undefined
        : description.replace(/^Present (when|while) /, 'When ');

// the arguments a part reads, its getter and the component's own `getPartProps()`: they get an
// object that records every property they ask for
function argsOf(instance: ZagComponent<any, any>, part: string): string[] {
    const read = new Set<string>();
    const record = (key: string | symbol) => typeof key === 'string' && read.add(key);
    const probe = new Proxy(
        {},
        { get: (_, key) => (record(key), undefined), has: (_, key) => (record(key), false) }
    );
    try {
        instance.getPartProps(part, probe as Record<string, unknown>);
    } catch {
        // it read what it needed before it failed
    }
    return [...read];
}

// each with a label: the item `a`, `b`, `1` or `2`, or `a` that is `disabled` or `checked`
function argVariants(args: string[]): Array<{ label: string; args: Record<string, unknown> }> {
    if (args.length === 0) return [{ label: 'a', args: {} }];
    // a value that is a string and one that is a number, such as a page
    const pick = (value: string, variant: number) => {
        const values: Record<string, unknown> = {
            value,
            index: variant,
            item: ITEMS[variant],
            type: 'checkbox',
        };
        return Object.fromEntries(args.filter(a => a in values).map(a => [a, values[a]]));
    };
    return [
        { label: 'a', args: pick('a', 0) },
        { label: 'b', args: pick('b', 1) },
        { label: '1', args: pick('1', 0) },
        { label: '2', args: pick('2', 1) },
        { label: 'disabled', args: { ...pick('a', 0), disabled: true } },
        { label: 'checked', args: { ...pick('a', 0), checked: true } },
    ];
}

/** One state a component is rendered in: its props, and the prop that makes it this state. */
interface Variant {
    props: Record<string, unknown>;
    /** A flag set to `true`, such as `open`. */
    flag?: string;
    /** A `default*` prop and its value. */
    prop?: string;
    value?: unknown;
}

// `defaultOpen` is about `open`
const stateProp = (prop: string) =>
    prop.replace(/^default([A-Z])/, (_, c: string) => c.toLowerCase());

/**
 * When an attribute is on, from the states it was rendered in: the flag, the argument of the item or
 * the value that turns it on or off, in the props a template has. `undefined` when no state tells.
 */
function conditionOf(
    on: (variant: number, label: string) => boolean | undefined,
    variants: Variant[],
    types: Record<string, string>
): string | undefined {
    const causes: string[] = [];
    const add = (cause: string) => !causes.includes(cause) && causes.push(cause);
    const flips = (a: boolean | undefined, b: boolean | undefined) =>
        a !== undefined && b !== undefined && a !== b;

    variants.forEach(({ flag }, index) => {
        if (!flag || !flips(on(index, 'a'), on(0, 'a'))) return;
        add(on(index, 'a') ? `\`${stateProp(flag)}\`` : `not \`${stateProp(flag)}\``);
    });
    for (const arg of ['disabled', 'checked']) {
        if (!flips(on(0, arg), on(0, 'a'))) continue;
        add(on(0, arg) ? `its item is \`${arg}\`` : `its item is not \`${arg}\``);
    }
    for (const [index, { prop, value }] of variants.entries()) {
        if (!prop) continue;
        const values = Array.isArray(value) ? value : [value];
        const own = values.includes('a') ? 'a' : values.includes(2) ? '2' : undefined;
        if (!own || !flips(on(index, own), on(index, own === 'a' ? 'b' : '1'))) continue;
        const name = stateProp(prop);
        const relation = Array.isArray(value) || /\[\]/.test(types[name] ?? '') ? 'in' : 'the';
        add(
            on(index, own)
                ? `its value is ${relation} \`${name}\``
                : `its value is not ${relation} \`${name}\``
        );
        break;
    }
    // a `default*` that is a flag, such as `defaultEdit`
    for (const [index, { prop, value }] of variants.entries()) {
        if (causes.length > 0 || !prop || value !== true || !flips(on(index, 'a'), on(0, 'a'))) {
            continue;
        }
        add(on(index, 'a') ? `\`${stateProp(prop)}\`` : `not \`${stateProp(prop)}\``);
    }
    return causes.length > 0 ? `When ${causes.join(', or ')}` : undefined;
}

function ssr(Ctor: ComponentClass, props: Record<string, unknown>) {
    try {
        return Ctor.ssr(createCollector(), props as never) as unknown as Record<string, any>;
    } catch {
        return undefined;
    }
}

function mergeFirstState(
    a: PartContract['firstState'],
    b: PartContract['firstState']
): PartContract['firstState'] {
    const merged = { ...a };
    for (const [attr, entry] of Object.entries(b)) {
        const before = merged[attr];
        if (!before) {
            merged[attr] = entry;
            continue;
        }
        const values = [
            ...new Set([
                ...(before.values ?? (before.value ? [before.value] : [])),
                ...(entry.values ?? (entry.value ? [entry.value] : [])),
            ]),
        ].toSorted();
        merged[attr] = {
            ...(values.length === 1 && { value: values[0] }),
            ...(values.length > 1 && { values }),
            ...((before.description || entry.description) && {
                description: before.description || entry.description,
            }),
        };
    }
    return merged;
}

function templatesOf(Ctor: ComponentClass, apis: unknown[]): string[] {
    const parts = new Set<string>(Ctor.templates);
    const collect = (entries: Entry[]) =>
        entries.forEach(
            entry => (parts.add(entry.part), entry.children && collect(entry.children))
        );
    for (const list of Object.values(Ctor.lists)) {
        for (const api of apis) {
            try {
                collect(typeof list === 'function' ? list(api) : list.entries(api));
            } catch {
                // a list of an api in another state
            }
        }
    }
    return [...parts];
}

/**
 * The contract of one component class: its parts, their markers and keys, the arguments of its
 * items and the attributes of the first state, found by rendering it on the server in several
 * states.
 *
 * @param Ctor - A component from `defineComponent()` or a `ZagComponent` of your own.
 * @param docs - What the docs of its Zag package say about it.
 */
export function contractOf(Ctor: ComponentClass, docs: ZagDocs = {}): ComponentContract {
    const listed = (Ctor.zag as unknown as { props?: unknown }).props;
    const props = Array.isArray(listed) ? (listed as string[]) : undefined;
    const has = (prop: string) => !props || props.includes(prop);
    // the props a machine requires, where it has them
    const base: Record<string, unknown> = {};
    if (props?.includes('collection')) base.collection = { items: ITEMS };
    // enough pages for an ellipsis, a few slides or inputs otherwise
    if (props?.includes('count')) base.count = props.includes('pageSize') ? 100 : 3;
    if (props?.includes('panels')) base.panels = [{ id: 'a' }, { id: 'b' }];
    const first = ssr(Ctor, base);
    if (!first) throw new Error(`${Ctor.componentName}: ssr() fails without props.`);

    const variants: Variant[] = [
        { props: base },
        ...FLAGS.filter(has).map(flag => ({ props: { ...base, [flag]: true }, flag })),
        // a collection in groups, which the browser can build from a template too
        ...(base.collection
            ? [
                  {
                      props: {
                          ...base,
                          collection: {
                              items: ITEMS.map(item => ({ ...item, group: 'g' })),
                              groupByKey: 'group',
                          },
                      },
                  },
              ]
            : []),
        // every state a machine starts in: `defaultValue`, `defaultPage`, `defaultStep`, …
        ...(props ?? ['defaultValue'])
            .filter(prop => /^default[A-Z]/.test(prop) && !FLAGS.includes(prop))
            .flatMap(prop =>
                VALUES.map(value => ({ props: { ...base, [prop]: value }, prop, value }))
            ),
    ];
    // by the index of their variant, `undefined` for one the machine rejects
    const rendered = variants.map(variant => ssr(Ctor, variant.props));
    const types = docs.props?.() ?? {};
    const prefix = markerPrefix(Ctor.componentName);
    const anatomy = (Ctor.zag as unknown as { anatomy?: { keys(): string[] } }).anatomy?.keys();
    const markerPart = (marker: string) =>
        marker.slice(prefix.length).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const instance = new Ctor({ ...base, id: 'contract' }).build();
    const parts: Record<string, PartContract> = {};
    const templates = templatesOf(
        Ctor,
        rendered.flatMap(result => (result ? [result.api] : []))
    );

    for (const part of Object.keys(first).filter(key => !RESERVED.has(key))) {
        const args = argsOf(instance, part);
        const declared = Ctor.keys[part] ?? [];
        const keys = [
            ...(args.includes('value') || args.includes('item') ? ['value'] : []),
            ...(args.includes('index') ? ['index'] : []),
            ...declared.filter(key => key !== 'value' && key !== 'index'),
        ];
        const seen = new Map<string, Set<string>>();
        // the attributes that are on, by `<variant>:<label>` of the state and the item
        const onIn = new Map<string, Set<string>>();
        // the marker the server writes: a getter of a variant writes the one of its part, such as
        // `dayTableCellTrigger` the one of `tableCellTrigger`
        let marker = prefix + toKebabCase(part);
        let confirmed = false;
        for (const [index, result] of rendered.entries()) {
            if (!result) continue;
            for (const { label, args } of argVariants(argsOf(instance, part))) {
                let html: Record<string, string>;
                try {
                    html = result[part](args);
                } catch {
                    continue;
                }
                const attributes = new Set<string>();
                onIn.set(`${index}:${label}`, attributes);
                const own = Object.keys(html).find(
                    name => name.startsWith(prefix) && html[name] === result.id
                );
                if (own && !confirmed) {
                    marker = own;
                    confirmed = true;
                }
                for (const attr of SHOWN) {
                    const value = html[attr];
                    if (value === undefined || OFF.test(value)) continue;
                    attributes.add(attr);
                    if (!seen.has(attr)) seen.set(attr, new Set());
                    seen.get(attr)!.add(value === attr ? '' : value);
                }
            }
        }
        // what an item records in the block: a part the server renders, with a value. `id` and
        // `htmlFor` are Zag's names for the value of a group
        const item =
            keys.includes('value') && !templates.includes(markerPart(marker))
                ? args.filter(
                      arg =>
                          !['value', 'index', 'item', 'id', 'htmlFor', ...declared].includes(arg) &&
                          !/^(on|get)[A-Z]/.test(arg)
                  )
                : [];

        const firstState: PartContract['firstState'] = {};
        for (const [attr, seenValues] of seen) {
            const on = (variant: number, label: string) =>
                onIn.get(`${variant}:${label}`)?.has(attr);
            const values = [...seenValues].filter(Boolean).toSorted();
            // on in every state: the server always writes it, the browser changes it once it mounted.
            // Not for a part with keys, whose items the states do not all reach
            const always =
                keys.length === 0 &&
                values.length <= 1 &&
                [...onIn.values()].every(attributes => attributes.has(attr));
            const zag = docs.attribute?.(part, attr);
            const description =
                conditionOf(on, variants, types) ??
                (always ? 'Always' : undefined) ??
                // the values of an attribute that has several, as Zag lists them
                (values.length > 1 ? zag : asCondition(zag)) ??
                GENERIC[attr];
            firstState[attr] = {
                ...(values.length === 1 && { value: values[0] }),
                ...(values.length > 1 && { values }),
                ...(description && { description }),
            };
        }
        // under the part of its marker, together with the getters of its variants. A variant whose
        // marker no state showed, a day cell that takes a date, is one of a part of the anatomy
        const name = markerPart(marker);
        if (!confirmed && anatomy && !anatomy.includes(name)) continue;
        const merged = parts[name];
        parts[name] = merged
            ? {
                  marker,
                  keys: [...new Set([...merged.keys, ...keys])],
                  ...((merged.item || item.length > 0) && {
                      item: [...new Set([...(merged.item ?? []), ...item])],
                  }),
                  ...((merged.text || Ctor.texts[part]) && { text: true as const }),
                  firstState: mergeFirstState(merged.firstState, firstState),
              }
            : {
                  marker,
                  keys,
                  ...(item.length > 0 && { item }),
                  ...(Ctor.texts[part] && { text: true as const }),
                  firstState,
              };
    }

    const data = props
        ?.filter(prop => prop !== 'id' && !isFunction(prop, types[prop]))
        .map(prop => [prop, wire(types[prop]?.replace(/ \| undefined$/, '') ?? '')] as const);
    return {
        ...(data && { props: Object.fromEntries(data) }),
        ...(Ctor.control && { control: Ctor.control }),
        ...(templates.length > 0 && { templates }),
        parts,
    };
}

/** The contract of the whole package, as `dist/contract.json` has it. */
export interface Contract {
    /** The version of html-primitives. */
    version: string;
    /**
     * The attributes that count as first state, `attributes`, and the values that mean off, `off`: an
     * attribute with one of them is the same as no attribute, so a template leaves it out.
     */
    firstState: { attributes: string[]; off: string[] };
    /** The components, by the name a template and `mountAll()` use. */
    components: Record<string, ComponentContract & { module: string }>;
}

/**
 * The contract of the package.
 *
 * @param classes - The component classes, by the module they come from, e.g. `html-primitives/tabs`.
 * @param version - The version of the package.
 * @param docs - What the docs of Zag say about a component, by its name.
 */
export function createContract(
    classes: Array<{ module: string; Ctor: ComponentClass }>,
    version: string,
    docs?: (component: string) => ZagDocs
): Contract {
    const components: Contract['components'] = {};
    for (const { module, Ctor } of classes.toSorted((a, b) =>
        a.Ctor.componentName.localeCompare(b.Ctor.componentName)
    )) {
        const contract = contractOf(Ctor, docs?.(Ctor.componentName));
        components[Ctor.componentName] = { module, ...contract };
    }
    return {
        version,
        firstState: { attributes: SHOWN, off: OFF.source.slice(2, -2).split('|') },
        components,
    };
}
