// The contract of the components: what a template in any language writes for each of them, made from
// the classes themselves. `scripts/contract.mjs` writes it to `dist/contract.json` on every build.

import { createCollector, type Collector } from './core/collector';
import {
    describeWhen,
    findWhen,
    firstStateOf,
    isOnIn,
    numberOf,
    operators,
    valuesOfType,
    type Comparison,
    type Condition,
    type Row,
    type When,
} from './core/contract-rules';
import { OFF, SHOWN } from './core/first-paint-check';
import { markerPrefix, toKebabCase } from './core/kebab';
import type { Entry } from './core/repeat';
import { partsOf, type ZagComponent } from './core/zag-component';

export type { Condition, When };

/**
 * An attribute of the first state: what a template writes while it is on. Without `value` and
 * `values` it is a bare attribute, `hidden`.
 */
export interface FirstStateAttribute {
    /** Its value while it is on: `aria-selected="true"`. */
    value?: string;
    /** Its values, for an attribute that has several: `data-state="optimal"` or `"suboptimal"`. */
    values?: string[];
    /** When it has each of its `values`, instead of `when`. At most one of them holds. */
    oneOf?: Array<{ value: string; when: When }>;
    /**
     * When it is on. Missing where no conditions give what Zag renders in every state it was compared
     * in, such as the `data-state` of a Slider's marker: `description` tells then. An `all` without
     * conditions is always on.
     */
    when?: When;
    /** What Zag writes while it is not on, `closed` or `false`. Missing where it writes nothing then. */
    off?: string;
    /** The same in words, from Zag's docs where `when` is missing. */
    description?: string;
}

/** What Zag renders for one instance: a test of the code that writes the first state in another language. */
export interface ContractCase {
    component: string;
    props: Record<string, unknown>;
    parts: Array<{
        part: string;
        /** The keys of the part and the arguments of its item. */
        args: Record<string, unknown>;
        /** The attributes of the first state Zag writes, `''` for a bare one. */
        attributes: Record<string, string>;
    }>;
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
    /**
     * What the machine takes for a prop nobody passes, as far as a rule needs it: `{ defaultPage: 1 }`.
     * They go below the props before a rule is evaluated.
     */
    defaults?: Record<string, string | number | true>;
    /** The part a surrounding Field labels and describes. */
    control?: string;
    /**
     * The parts the browser can clone from a `<template>` of the part, for the entries the markup does
     * not have, see Templates in the docs.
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

/** A state to render besides the ones found by the types of the props, from reading the machine. */
export interface ContractState {
    props: Record<string, unknown>;
    /** The arguments to call a getter with, by its name: `{ item: [{ type: 'page', value: 3 }] }`. */
    args?: Record<string, Array<Record<string, unknown>>>;
}

/** What is known about a component beyond its class: the docs of its Zag package, and states of our own. */
export interface ZagDocs {
    /** When Zag sets an attribute of a part. */
    attribute?(part: string, attr: string): string | undefined;
    /** The types of the props, by name. */
    props?(): Record<string, string> | undefined;
    /** Whether `props()` has every prop, for a machine that does not list them. */
    hasAllProps?: boolean;
    /** The states its types do not lead to, see `scripts/contract-states.mjs`. */
    states?(): ContractState[] | undefined;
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
// `hidden="until-found"` for a bare `hidden`: when it is on stays the same
const SPECIAL = new Set(['hiddenUntilFound']);
// a value in every shape a machine takes one, a list first: `'a'` is in `['a']` and in `'a'`. The
// ones a machine rejects throw and are skipped
const VALUES: unknown[] = [['a'], 'a', ['2026-12-24'], [50], 50, 2, true];
const GUESSES: unknown[][] = [
    [['a'], ['b']],
    ['a', 'b'],
    [1, 2],
];
const ITEMS = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
];
const DISABLED_ITEM = { collection: { items: [{ ...ITEMS[0], disabled: true }, ITEMS[1]] } };
// when an attribute is on, where neither the states nor Zag's docs tell
const GENERIC: Record<string, string> = {
    hidden: 'When it does not show',
    disabled: 'When disabled',
    'aria-selected': 'When selected',
    'aria-expanded': 'When open',
    'aria-checked': 'When checked, "mixed" when indeterminate',
    'aria-pressed': 'When pressed',
    'aria-current': 'When current',
    'aria-disabled': 'When disabled',
    'aria-invalid': 'When invalid',
    checked: 'When checked',
    required: 'When required',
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

// the item `a`, `b`, `1` or `2`, and `a` that is `disabled` or `checked`
function argVariants(args: string[]): Array<Record<string, unknown>> {
    if (args.length === 0) return [{}];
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
        pick('a', 0),
        pick('b', 1),
        pick('1', 0),
        pick('2', 1),
        { ...pick('a', 0), disabled: true },
        { ...pick('a', 0), checked: true },
    ];
}

// the arguments of an item that are on or off
const ITEM_FLAGS = ['disabled', 'checked', 'invalid', 'readOnly', 'current'];

// the arguments the cases vary, so "in every case" says something about them
const VARIED = new Set(['value', 'item', 'index', ...ITEM_FLAGS]);

// `defaultOpen` is about `open`
const stateProp = (prop: string) =>
    prop.replace(/^default([A-Z])/, (_, c: string) => c.toLowerCase());

function ssr(Ctor: ComponentClass, props: Record<string, unknown>) {
    try {
        return Ctor.ssr(createCollector(), props as never) as unknown as Record<string, any>;
    } catch {
        return undefined;
    }
}

/**
 * The same class, with a list of the props its machine and `connect()` read for the first state. One that
 * is never read cannot change it, so no random state has to spend a place on it.
 */
function traced(Ctor: ComponentClass): { Ctor: ComponentClass; read: Set<string> } {
    const read = new Set<string>();
    type Reader = (params: any, ...rest: any[]) => any;
    const spy =
        (fn: Reader): Reader =>
        (params, ...rest) =>
            fn({ ...params, prop: (key: string) => (read.add(key), params.prop(key)) }, ...rest);
    const { machine, connect } = Ctor.zag as unknown as {
        machine: Record<'initialState' | 'context' | 'props', Reader | undefined> & {
            computed?: Record<string, Reader>;
        };
        connect: Reader;
    };
    // what the machine makes its own props from, `modal` for `trapFocus`: read by name, not by the
    // `...props` that copies them all. Zag makes them again for every prop it reads: once per instance,
    // which has a scope of its own, is enough on the server
    const madeFor = new WeakMap<object, object>();
    const props: Reader = params => {
        const before = madeFor.get(params.scope);
        if (before) return before;
        const reads = new Map<string, number>();
        let copies = 0;
        const watched = new Proxy(params.props, {
            get(target, key) {
                if (typeof key === 'string') {
                    reads.set(key, (reads.get(key) ?? 0) + 1);
                    if (copies === 0) read.add(key);
                }
                return target[key];
            },
            ownKeys: target => (copies++, Reflect.ownKeys(target)),
        });
        const made = machine.props!({ ...params, props: watched });
        for (const [key, times] of reads) if (times > copies) read.add(key);
        madeFor.set(params.scope, made);
        return made;
    };
    const zag = {
        ...Ctor.zag,
        machine: {
            ...machine,
            ...(machine.props && { props }),
            ...(machine.initialState && { initialState: spy(machine.initialState) }),
            ...(machine.context && { context: spy(machine.context) }),
            ...(machine.computed && {
                computed: Object.fromEntries(
                    Object.entries(machine.computed).map(([name, fn]) => [name, spy(fn)])
                ),
            }),
        },
        connect: spy(connect),
    };
    const Traced = class extends (Ctor as any) {
        static zag = zag;
    };
    return { Ctor: Traced as unknown as ComponentClass, read };
}

/**
 * The names the code of a component compares something with, such as the `large` of
 * `prop('size') === 'large'`: values to try for a prop nobody knows the type of.
 */
function comparedNames({ zag }: ComponentClass): string[] {
    const code: string[] = [];
    const collect = (value: unknown) => {
        if (typeof value === 'function') code.push(Function.prototype.toString.call(value));
        else if (value && typeof value === 'object') Object.values(value).forEach(collect);
    };
    collect([zag.machine, zag.connect]);
    const text = code.join('\n');
    const name = /(['"`])([\w-]+)\1/.source;
    const compared = [
        ...text.matchAll(new RegExp(`(?:[=!]==?|\\bcase)\\s*${name}`, 'g')),
        ...text.matchAll(new RegExp(`${name}\\s*[=!]==?`, 'g')),
        ...[...text.matchAll(/\[([^[\]]*)\]\s*\.includes\(/g)].flatMap(([, list]) => [
            ...list.matchAll(new RegExp(name, 'g')),
        ]),
    ];
    return [...new Set(compared.map(match => match[2]))];
}

/**
 * The props a component reads for its first state, for one that does not list them: also those it only
 * reads once another prop has a value.
 */
function readProps(Original: ComponentClass, names: string[]): string[] {
    const { Ctor, read } = traced(Original);
    const render = (props: Record<string, unknown>) => {
        const html = ssr(Ctor, props);
        if (!html) return;
        const instance = new Ctor({ ...props, id: 'contract' }).build() as ZagComponent;
        for (const part of partsOf(html.api)) {
            for (const args of argVariants(argsOf(instance, part))) {
                try {
                    html[part](args);
                } catch {
                    // it read what it needed before it failed
                }
            }
        }
    };
    render({});
    // a prop that is found on the way is tried in its turn
    for (const prop of read) {
        for (const value of [true, ...GUESSES.flat(), ...names]) render({ [prop]: value });
        // one can wait for several others
        render(Object.fromEntries([...read].map(name => [name, true])));
    }
    return [...read];
}

/** An attribute with the values it was seen with, `''` for a bare one. */
function attributeOf(seen: Iterable<string>, description?: string): FirstStateAttribute {
    const values = [...new Set(seen)].filter(Boolean).toSorted();
    // Zag's "Present when" as "When"; a list of values, for an attribute that has several, says no when
    const text = values.length > 1 ? description : asCondition(description);
    return {
        ...(values.length === 1 && { value: values[0] }),
        ...(values.length > 1 && { values }),
        ...(text && { description: text }),
    };
}

const valuesIn = ({ values, value = '' }: FirstStateAttribute) => values ?? [value];

function mergeFirstState(
    a: PartContract['firstState'],
    b: PartContract['firstState']
): PartContract['firstState'] {
    const merged = { ...a };
    for (const [attr, entry] of Object.entries(b)) {
        const before = merged[attr];
        merged[attr] = before
            ? attributeOf(
                  [...valuesIn(before), ...valuesIn(entry)],
                  before.description ?? entry.description
              )
            : entry;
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

/** A getter of the server api, the part it writes and the arguments it reads. */
interface Getter {
    getter: string;
    part: string;
    args: string[];
    /** The `ITEM_FLAGS` that change its first state. */
    flags: string[];
}

type Rendered = ReturnType<typeof ssr>;

/** The first state of every part of a rendered instance, with the arguments a template has for it. */
function shownIn(
    rendered: Rendered,
    getters: Getter[],
    values: unknown[] = ['a', 'b'],
    collection?: Array<Record<string, unknown>>
): ContractCase['parts'] {
    if (!rendered) return [];
    return getters.flatMap(({ getter, part, args: read, flags }) => {
        const takes = (arg: string) => read.includes(arg);
        const isItem = takes('value') || takes('item');
        // one of several triggers of a Dialog has a value, the only one has none
        const isTrigger = isItem && /trigger$/i.test(part) && 'triggerValue' in rendered.api;
        const elements = isItem || takes('index') ? values : [undefined];
        return [...elements, ...(isTrigger ? [undefined] : [])].flatMap((value, index) => {
            const known: Array<Record<string, unknown>> = collection ?? ITEMS;
            const item = known.find(entry => entry.value === value);
            // no template renders an item its collection does not have
            if (collection && isItem && value !== undefined && !item) return [];
            const own: Record<string, unknown> = {
                ...(isItem && value !== undefined && { value }),
                ...(takes('index') && { index }),
                ...(takes('type') && { type: 'checkbox' }),
                ...(item?.disabled === true && { disabled: true }),
            };
            // `false` is not the same as leaving it out: it can win over the prop of the root
            const variants = [
                own,
                ...flags.flatMap(flag => [true, false].map(on => ({ ...own, [flag]: on }))),
            ];
            return variants.flatMap(args => {
                try {
                    const html = rendered[getter](takes('item') ? { ...args, item } : args);
                    return [{ part, args, attributes: firstStateOf(html) }];
                } catch {
                    return []; // it takes another kind of value, such as a date
                }
            });
        });
    });
}

// how many states of props picked at random a condition is held against
const RANDOM_STATES = 300;

/** The same numbers from 0 to 1 on every build, so the contract only changes with what Zag renders. */
function randomNumbers(): () => number {
    let seed = 1;
    return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

/**
 * What Zag renders for the instances of a component. `cases`: every value of the props that change its
 * first state, alone and in pairs, so a condition that is only right on its own shows. `random`: two to
 * four of the props the machine reads with any of their values, for what only shows together, such as a
 * `value` below `min`.
 */
function casesOf(
    Original: ComponentClass,
    base: Record<string, unknown>,
    getters: Getter[],
    props: string[],
    isListed: boolean,
    names: string[],
    types: Record<string, string>,
    defaults: Record<string, unknown>,
    known: ContractState[] = []
): { cases: ContractCase[]; random: ContractCase[]; untried: string[] } {
    const { Ctor, read } = traced(Original);
    // pages, steps of a slider: the values of the parts are numbers where the prop's is
    const values = /number/.test(types.value ?? types.page ?? '') ? [1, 2, 50] : ['a', 'b'];
    // the props with a value the machine took: `'a'` is no `min` of a DatePicker
    const tried = new Set<string>();
    // the values a part takes where the states name them, `loading` for an indicator: `a` is none
    const named: NonNullable<ContractState['args']> = {};
    for (const [getter, list] of known.flatMap(state => Object.entries(state.args ?? {}))) {
        if (list.some(args => 'value' in args)) named[getter] ??= list;
    }
    const render = (
        own: Record<string, unknown>,
        args: ContractState['args'] = {}
    ): ContractCase | undefined => {
        const all = { ...base, ...own };
        // no range: what a machine makes of it is nothing to promise
        const [min, max] = ['min', 'max'].map(name => numberOf(all[name] ?? defaults[name]));
        if (min !== undefined && max !== undefined && min >= max) return undefined;
        const items = (all.collection as typeof DISABLED_ITEM.collection | undefined)?.items;
        const rendered = ssr(Ctor, all);
        if (rendered) Object.keys(own).forEach(prop => tried.add(prop));
        const usual = getters.filter(({ getter }) => !(getter in named));
        const parts = shownIn(rendered, usual, values, items);
        for (const { getter, part } of rendered ? getters : []) {
            for (const passed of args[getter] ?? named[getter] ?? []) {
                const { item: _, ...rest } = passed;
                parts.push({
                    part,
                    args: rest,
                    attributes: firstStateOf(rendered![getter](passed)),
                });
            }
        }
        return parts.length > 0 ? { component: Ctor.componentName, props: all, parts } : undefined;
    };
    const first = render({});
    if (!first) return { cases: [], random: [], untried: [] };
    const changes = (own: Record<string, unknown>) => {
        const result = render(own);
        return !!result && JSON.stringify(result.parts) !== JSON.stringify(first.parts);
    };

    const settings = props
        .filter(prop => !SPECIAL.has(prop) && !(prop in base))
        .map(prop => {
            const type = types[prop];
            const isText = !isListed && /\bstring\b(?!\[)/.test(type ?? '');
            const typed = [...valuesOfType(type ?? ''), ...(isText ? names : [])].map(value => ({
                [prop]: value,
            }));
            // an object of a component of our own, such as the votes of a poll, gets the guesses
            if (type && (isListed || typed.length > 0)) return typed;
            if (FLAGS.includes(prop)) return [true, false].map(value => ({ [prop]: value }));
            if (isFunction(prop, type)) return [];
            // the default of the machine says what it is
            const own = typeof defaults[prop];
            if (own === 'number' || own === 'boolean') {
                return valuesOfType(own).map(value => ({ [prop]: value }));
            }
            // without a type: a list the machine looks into, or else the first it takes, and `true`
            const [list, ...others] = GUESSES.map(guess => guess.map(value => ({ [prop]: value })));
            const [a, b] = list.map(state => JSON.stringify(render(state)?.parts));
            const taken =
                a && b && a !== b ? list : others.find(all => all.every(one => render(one)));
            return [...(taken ?? []), { [prop]: true }, ...names.map(value => ({ [prop]: value }))];
        });
    if (base.collection) settings.push([DISABLED_ITEM, { collection: { items: [] } }]);

    const relevant = settings.filter(group => group.some(changes));
    const states: Array<Record<string, unknown>> = relevant.flat();
    for (const [index, group] of relevant.entries()) {
        for (const other of relevant.slice(index + 1).flat()) {
            for (const one of group) {
                // a template passes `open` or `defaultOpen`, not both
                const [a, b] = [one, other].map(state => stateProp(Object.keys(state)[0]));
                if (a !== b) states.push({ ...one, ...other });
            }
        }
    }

    const cases = [
        first,
        ...states.flatMap(state => render(state) ?? []),
        ...known.map(state => {
            const result = render(state.props, state.args);
            if (result) return result;
            throw new Error(`${Ctor.componentName}: no state for ${JSON.stringify(state)}.`);
        }),
    ];

    // after the cases, which had the machine read what it reads. Without a list of its props a component
    // of our own may read them elsewhere, and keeps all
    const isRead = (prop: string) => !isListed || read.has(prop);
    const groups = settings.filter(
        group => relevant.includes(group) || group.some(state => Object.keys(state).some(isRead))
    );
    const shows = (result?: ContractCase) => result && JSON.stringify(result.parts);
    // `value` starts a machine like `defaultValue`: one of the two is enough here
    const isTwin = (group: Array<Record<string, unknown>>) => {
        const [prop] = Object.keys(group[0]);
        const twin = `default${prop[0].toUpperCase()}${prop.slice(1)}`;
        return groups.some(other => twin in other[0]);
    };
    const mixed = groups.filter(group => !isTwin(group));
    const thirds = mixed.filter(group => relevant.includes(group)).flat();
    const alone = new Map(mixed.flat().map(state => [state, shows(render(state))]));
    const nameOf = (state: Record<string, unknown>) => stateProp(Object.keys(state)[0]);

    // a prop that does nothing alone, `min` without a value: with each other one, and where the two do
    // something together, with every third, for the `invalid: false` that wins over a `value` below `min`
    const together: ContractCase[] = [];
    for (const group of mixed.filter(one => !relevant.includes(one))) {
        for (const others of mixed.filter(other => other !== group)) {
            const pairs = group.flatMap(one =>
                others
                    .filter(other => nameOf(one) !== nameOf(other))
                    .map(other => ({ one, other, result: render({ ...one, ...other }) }))
            );
            const does = pairs.filter(({ one, other, result }) => {
                const shown = shows(result);
                return !!result && shown !== alone.get(one) && shown !== alone.get(other);
            });
            // also the values that do nothing together: they say which ones it takes
            if (does.length > 0) together.push(...pairs.flatMap(({ result }) => result ?? []));
            for (const { one, other } of does) {
                for (const third of thirds) {
                    if (![one, other].some(state => nameOf(state) === nameOf(third))) {
                        const all = render({ ...one, ...other, ...third });
                        if (all) together.push(all);
                    }
                }
            }
        }
    }

    const next = randomNumbers();
    const pick = <T>(list: T[]): T => list[Math.floor(next() * list.length)];
    const random = Array.from({ length: groups.length > 1 ? RANDOM_STATES : 0 }, () => {
        const picked: Record<string, unknown> = {};
        for (let left = 2 + Math.floor(next() * 3); left > 0; left--) {
            const [[prop, value]] = Object.entries(pick(pick(groups)));
            const isTaken = Object.keys(picked).some(other => stateProp(other) === stateProp(prop));
            if (!isTaken) picked[prop] = value;
        }
        return picked;
    });
    return {
        cases,
        random: [...together, ...random.flatMap(state => render(state) ?? [])],
        untried: props.filter(prop => isRead(prop) && !tried.has(prop) && !(prop in base)),
    };
}

/** Without the elements two getters render differently for the same part, a Toolbar's button and link. */
function withoutContradictions(instance: ContractCase): ContractCase {
    const byArgs = new Map<string, Set<string>>();
    const key = ({ part, args }: ContractCase['parts'][number]) => JSON.stringify([part, args]);
    for (const part of instance.parts) {
        const seen = byArgs.get(key(part)) ?? new Set();
        byArgs.set(key(part), seen.add(JSON.stringify(part.attributes)));
    }
    const parts = instance.parts.filter(part => byArgs.get(key(part))!.size === 1);
    return { ...instance, parts };
}

/**
 * Adds when each attribute is on: the conditions that give what Zag rendered in every case and every
 * random state. An attribute without them keeps the description of Zag's docs.
 *
 * @returns The random states the conditions of the cases alone were wrong about.
 */
function addConditions(
    parts: Record<string, PartContract>,
    cases: ContractCase[],
    random: ContractCase[],
    getters: Getter[],
    defaults: NonNullable<ComponentContract['defaults']>
): ContractCase[] {
    const states = [...cases, ...random];
    const disproved = new Set<ContractCase>();
    const passed = [
        ...Object.entries(defaults),
        ...states.flatMap(({ props }) => Object.entries(props)),
    ];
    const isList = (name: string) =>
        passed.some(([prop, value]) => stateProp(prop) === name && Array.isArray(value));
    // an item of a collection carries its own `disabled`, no getter reads it
    const flags = [...new Set(['disabled', ...getters.flatMap(getter => getter.flags)])];
    // what a template passes: a prop that is on or off, one that names values, an argument of an item
    const names = [...new Set(passed.map(([prop]) => stateProp(prop)))].filter(
        prop => !['collection', 'count', 'panels'].includes(prop)
    );
    const named = new Set(
        passed.flatMap(([prop, value]) => (typeof value === 'boolean' ? [] : [stateProp(prop)]))
    );
    const conditions = [
        ...names.map(prop => ({ prop })),
        ...flags.map(item => ({ item })),
        ...names.filter(prop => named.has(prop)).map(valueIn => ({ valueIn })),
    ].flatMap((condition): Condition[] => [condition, { ...condition, not: true }]);
    // a value with a name, `indeterminate` or the `type` of an indicator, is no value of an item
    const isName = (value: unknown): value is string =>
        typeof value === 'string' && /^[a-z][a-z-]{2,}$/i.test(value);
    const is = [
        ...passed.map(([prop, value]) => ({ prop: stateProp(prop), is: value })),
        ...states
            .flatMap(state => state.parts.flatMap(({ args }) => Object.entries(args)))
            .map(([item, value]) => ({ item, is: value })),
    ].filter(condition => isName(condition.is)) as Array<{ is: string } & Condition>;
    // numbers: a prop that is 0 or 1, or next to a limit, an argument or a length next to a prop
    const numbers = names.filter(name =>
        passed.some(([prop, value]) => stateProp(prop) === name && numberOf(value) !== undefined)
    );
    const isBound = (name: string) => /^(min|max|low|high)/.test(name);
    const compare = (left: Partial<Comparison>, right: string | number) =>
        operators.map((operator): Condition => ({ ...left, [operator]: right }));
    const compared = [
        ...numbers
            .filter(prop => !isBound(prop))
            .flatMap(prop => [
                ...[0, 1].flatMap((is): Condition[] => [
                    { prop, is },
                    { prop, is, not: true },
                ]),
                ...[...numbers.filter(isBound), 0].flatMap(limit => compare({ prop }, limit)),
            ]),
        ...numbers.flatMap(prop => ['value', 'index'].flatMap(item => compare({ item }, prop))),
        ...numbers
            .filter(isBound)
            .flatMap(prop => (names.includes('value') ? compare({ length: 'value' }, prop) : [])),
        // `invalid: false` can win over what the numbers say
        ...names
            .filter(name =>
                passed.some(([prop, value]) => stateProp(prop) === name && value === false)
            )
            .map((prop): Condition => ({ prop, is: false, not: true })),
    ];
    const equals = [...new Map(is.map(one => [JSON.stringify(one), one])).values()].flatMap(
        (condition): Condition[] => [condition, { ...condition, not: true }]
    );
    // an item that does not say takes the prop: only where the simple ones do not do
    const inherited = flags
        .filter(flag => names.includes(flag))
        .map((flag): Condition => ({ item: flag, prop: flag }));

    type StateRow = Row & { state: ContractCase; isRandom: boolean };
    // a search over the cases, again with every random state that says otherwise: far fewer rows than all
    const search = (
        rows: StateRow[],
        possible: Condition[],
        isNested = false
    ): When | undefined => {
        const used = rows.filter(row => !row.isRandom);
        for (;;) {
            const when = findWhen(used, possible, isNested);
            const wrong = when && rows.find(row => isOnIn(when, row) !== row.on);
            if (!wrong) return when;
            disproved.add(wrong.state);
            used.push(wrong);
        }
    };

    for (const [name, { firstState }] of Object.entries(parts)) {
        const shown = states.flatMap((state, index) =>
            state.parts
                .filter(({ part }) => part === name)
                .map(part => ({
                    ...part,
                    props: { ...defaults, ...state.props },
                    state,
                    isRandom: index >= cases.length,
                }))
        );
        const takesValue = shown.some(({ args }) => 'value' in args);
        // "in every case" says little of a getter with arguments: no case has the group of an
        // `itemGroup` or the state of an `indicator`
        const isKnown = getters.every(
            ({ part, args }) => part !== name || args.every(arg => VARIED.has(arg))
        );
        const possible = conditions.filter(condition => takesValue || !('valueIn' in condition));
        // one of several triggers has a value, the only one has none
        if (takesValue && shown.some(({ args }) => !('value' in args))) {
            possible.push({ item: 'value' }, { item: 'value', not: true });
        }
        const simplest = (rows: StateRow[]): When | undefined =>
            search(rows, possible) ??
            search(rows, [...possible, ...inherited]) ??
            search(rows, [...possible, ...equals]) ??
            search(rows, [...possible, ...inherited, ...equals], true) ??
            search(rows, [...possible, ...compared]) ??
            search(rows, [...possible, ...equals, ...compared], true);
        const attributes = new Set([
            ...Object.keys(firstState),
            ...shown.flatMap(part => Object.keys(part.attributes)),
        ]);
        for (const attr of attributes) {
            const values = shown.map((part): string | undefined => part.attributes[attr]);
            const isOff = (value?: string) => value === undefined || OFF.test(value);
            // one that only ever says off, the `closed` of a content that is open without a word, is on
            // while it says so
            const onlyOff = values.every(isOff);
            // one with two values and no word for off, `visible` and `hidden`: the last is on
            const [other, last, ...more] = [...new Set(values)].toSorted();
            const before = firstState[attr];
            const isPair =
                last !== undefined &&
                more.length === 0 &&
                !values.some(isOff) &&
                (!before || valuesIn(before).every(value => value === other || value === last));
            const isOn = (value?: string) => {
                if (isPair) return value === last;
                return onlyOff ? value !== undefined : !isOff(value);
            };
            const entry = attributeOf(
                [
                    ...(before ? valuesIn(before) : []).filter(value => !isPair || value !== other),
                    ...values.filter((value): value is string => isOn(value)),
                ],
                before?.description ?? GENERIC[attr]
            );
            const rowsOf = (holds: (value?: string) => boolean): StateRow[] =>
                shown.map(({ props, args, state, isRandom }, index) => ({
                    props,
                    args,
                    on: holds(values[index]),
                    state,
                    isRandom,
                }));
            const rows = rowsOf(isOn);
            // one that no case turned on is not known well enough
            const isAlways = rows.every(row => row.on);
            const when =
                !entry.values && rows.some(row => row.on) && (isKnown || !isAlways)
                    ? simplest(rows)
                    : undefined;
            const off = new Set(values.filter(value => !isOn(value)));
            // one that is off with a word here and without one there: only an item of a menu that can be
            // checked is `unchecked`
            const word = when && off.size === 2 && off.has(undefined) ? [...off].find(Boolean) : '';
            const listed = entry.values ?? (word ? [entry.value ?? '', word] : undefined);
            const oneOf = listed?.flatMap(value => {
                const own = rowsOf(one => one === value);
                const found = own.some(row => row.on) && simplest(own);
                return found ? [{ value, when: found }] : [];
            });
            const isListed = !!oneOf && oneOf.length === listed!.length;
            if (onlyOff && (!when || isAlways)) {
                if (!before) continue;
                firstState[attr] = before;
                continue;
            }
            firstState[attr] = isListed
                ? {
                      oneOf,
                      ...(off.size === 1 && !off.has(undefined) && { off: [...off][0] }),
                      description: oneOf
                          .map(
                              one =>
                                  `\`${one.value}\` ${describeWhen(one.when, isList).replace('When', 'when')}`
                          )
                          .join('; '),
                  }
                : when
                  ? {
                        ...entry,
                        when,
                        ...(off.size === 1 && !off.has(undefined) && { off: [...off][0] }),
                        description: describeWhen(when, isList),
                    }
                  : entry;
        }
    }
    return [...disproved];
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
    return inspect(Ctor, docs).contract;
}

function inspect(
    Ctor: ComponentClass,
    docs: ZagDocs = {}
): { contract: ComponentContract; cases: ContractCase[]; untried: string[] } {
    const listed = (Ctor.zag as unknown as { props?: unknown }).props;
    const isListed = Array.isArray(listed);
    // the props of a Zag package have types
    const names = isListed ? [] : comparedNames(Ctor);
    const documented = docs.props?.() ?? {};
    const hasAllProps = isListed || !!docs.hasAllProps;
    const props = isListed
        ? (listed as string[])
        : hasAllProps
          ? Object.keys(documented)
          : [
                ...new Set([
                    // a component can read them where it does not show, such as its `fieldContext()`
                    ...FLAGS,
                    'defaultValue',
                    ...readProps(Ctor, names),
                    ...Object.keys(documented),
                ]),
            ];
    const has = (prop: string) => props.includes(prop);
    // the props a machine requires, where it has them
    const base: Record<string, unknown> = {};
    if (props.includes('collection')) base.collection = { items: ITEMS };
    // enough pages for an ellipsis, a few slides or inputs otherwise
    if (props.includes('count')) base.count = props.includes('pageSize') ? 100 : 3;
    if (props.includes('panels')) base.panels = [{ id: 'a' }, { id: 'b' }];
    const first = ssr(Ctor, base);
    if (!first) throw new Error(`${Ctor.componentName}: ssr() fails without props.`);

    const states: Array<Record<string, unknown>> = [
        base,
        ...FLAGS.filter(has).map(flag => ({ ...base, [flag]: true })),
        // a collection in groups, which the browser can build from a template too
        ...(base.collection
            ? [
                  {
                      ...base,
                      collection: {
                          items: ITEMS.map(item => ({ ...item, group: 'g' })),
                          groupByKey: 'group',
                      },
                  },
              ]
            : []),
        // every state a machine starts in: `defaultValue`, `defaultPage`, `defaultStep`, …
        ...props
            .filter(prop => /^default[A-Z]/.test(prop) && !FLAGS.includes(prop))
            .flatMap(prop => VALUES.map(value => ({ ...base, [prop]: value }))),
    ];
    // without the ones the machine rejects
    const rendered = states.flatMap(state => ssr(Ctor, state) ?? []);
    // `boolean | undefined` is a `boolean`
    const types = Object.fromEntries(
        Object.entries(documented).map(([prop, type]) => [
            prop,
            wire(type.replace(/ \| undefined$/, '')),
        ])
    );
    const prefix = markerPrefix(Ctor.componentName);
    const anatomy = Ctor.zag.anatomy?.keys();
    const markerPart = (marker: string) =>
        marker.slice(prefix.length).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const instance = new Ctor({ ...base, id: 'contract' }).build();
    const parts: Record<string, PartContract> = {};
    // the part of every getter: `optionItem` is an `item`
    const getters: Getter[] = [];
    const templates = templatesOf(
        Ctor,
        rendered.map(result => result.api)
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
        const flags = new Set<string>();
        // the marker the server writes: a getter of a variant writes the one of its part, such as
        // `dayTableCellTrigger` the one of `tableCellTrigger`
        let marker = prefix + toKebabCase(part);
        let confirmed = false;
        for (const result of rendered) {
            const [one] = argVariants(args);
            for (const flag of ITEM_FLAGS) {
                try {
                    const [without, with_] = [one, { ...one, [flag]: true }].map(variant =>
                        JSON.stringify(firstStateOf(result[part](variant)))
                    );
                    if (without !== with_) flags.add(flag);
                } catch {
                    // it takes another kind of value, such as a date
                }
            }
            for (const variant of argVariants(args)) {
                let html: Record<string, string>;
                try {
                    html = result[part](variant);
                } catch {
                    continue;
                }
                const own = Object.keys(html).find(
                    name => name.startsWith(prefix) && html[name] === result.id
                );
                if (own && !confirmed) {
                    marker = own;
                    confirmed = true;
                }
                for (const [attr, value] of Object.entries(firstStateOf(html))) {
                    if (OFF.test(value)) continue;
                    seen.set(attr, (seen.get(attr) ?? new Set()).add(value));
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
        for (const [attr, values] of seen) {
            firstState[attr] = attributeOf(values, docs.attribute?.(part, attr) ?? GENERIC[attr]);
        }
        // under the part of its marker, together with the getters of its variants. A variant whose
        // marker no state showed, a day cell that takes a date, is one of a part of the anatomy
        const name = markerPart(marker);
        if (!confirmed && anatomy && !anatomy.includes(name)) continue;
        // the cells of a calendar take a date, and only the browser renders them
        const isCell = Ctor.templates?.includes(name) && args.includes('value');
        if (!isCell) getters.push({ getter: part, part: name, args, flags: [...flags] });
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

    // the parts without a getter, which the component fills itself, such as an empty state: a server
    // that takes only the parts of the contract needs their names too
    for (const name of anatomy ?? []) {
        parts[name] ??= {
            marker: prefix + toKebabCase(name),
            keys: Ctor.keys[name] ?? [],
            firstState: {},
        };
    }

    // what the machine takes for a prop nobody passes: numbers, names and what is on
    let taken: Record<string, unknown> = {};
    try {
        const { machine } = Ctor.zag as unknown as { machine: { props?(params: object): object } };
        taken = { ...machine.props?.({ props: { ...base, id: 'contract' }, scope: {} }) };
    } catch {
        // its defaults need a browser
    }
    const defaults = Object.fromEntries(
        Object.entries(taken).filter(
            ([prop, value]) =>
                prop !== 'id' &&
                !(prop in base) &&
                (value === true || Number.isFinite(value) || (value && typeof value === 'string'))
        )
    ) as NonNullable<ComponentContract['defaults']>;

    const { cases, random, untried } = casesOf(
        Ctor,
        base,
        getters,
        props,
        isListed,
        names,
        types,
        taken,
        docs.states?.()
    );
    // the ones that disproved a condition are cases of their own, for the code of another language
    cases.push(...addConditions(parts, cases, random, getters, defaults));

    const seen = new Set<string>();
    const shipped = cases.map(withoutContradictions).filter(({ props: own, parts: elements }) => {
        // two props that render what others did add nothing to test
        const key = JSON.stringify(elements);
        const isNew = !seen.has(key);
        seen.add(key);
        return isNew || Object.keys(own).length <= Object.keys(base).length + 1;
    });

    const data = props
        .filter(prop => prop !== 'id' && !isFunction(prop, types[prop]))
        .map(prop => [prop, types[prop] ?? ''] as const);
    // only the ones a rule reads
    const rules = JSON.stringify(parts);
    const used = Object.entries(defaults).filter(([prop]) =>
        rules.includes(`:"${stateProp(prop)}"`)
    );
    return {
        contract: {
            // read ones only are not all: an action can read more
            ...(hasAllProps && { props: Object.fromEntries(data) }),
            ...(used.length > 0 && { defaults: Object.fromEntries(used) }),
            ...(Ctor.control && { control: Ctor.control }),
            ...(templates.length > 0 && { templates }),
            parts,
        },
        cases: shipped,
        untried: untried.filter(prop => prop !== 'id' && !isFunction(prop, types[prop])),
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

/** What Zag renders for every component, as `dist/contract-cases.json` has it. */
export interface ContractCases {
    /** The version of html-primitives. */
    version: string;
    cases: ContractCase[];
}

/**
 * The contract of the package, and the cases to test the code against that writes the first state in
 * another language.
 *
 * @param classes - The component classes, by the module they come from, e.g. `html-primitives/tabs`.
 * @param version - The version of the package.
 * @param docs - What the docs of Zag say about a component, by its name.
 * @returns Also `untried`: the props by component that the machine reads and no state gave a value,
 * which a rule may miss.
 */
export function createContract(
    classes: Array<{ module: string; Ctor: ComponentClass }>,
    version: string,
    docs?: (component: string) => ZagDocs
): { contract: Contract; cases: ContractCases; untried: Record<string, string[]> } {
    const components: Contract['components'] = {};
    const cases: ContractCase[] = [];
    const untried: Record<string, string[]> = {};
    for (const { module, Ctor } of classes.toSorted((a, b) =>
        a.Ctor.componentName.localeCompare(b.Ctor.componentName)
    )) {
        const result = inspect(Ctor, docs?.(Ctor.componentName));
        components[Ctor.componentName] = { module, ...result.contract };
        cases.push(...result.cases);
        if (result.untried.length > 0) untried[Ctor.componentName] = result.untried;
    }
    return {
        contract: {
            version,
            firstState: { attributes: SHOWN, off: OFF.source.slice(2, -2).split('|') },
            components,
        },
        cases: { version, cases },
        untried,
    };
}
