// random props the contract was not made from: does each rule still say what Zag renders?
// usage, after `pnpm build`: node .claude/skills/contract/fuzz.mjs <repo root> [runs per component] [seed]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = pathToFileURL(process.argv[2] + '/');
const RUNS = +(process.argv[3] ?? 400);
const load = f => import(new URL(f, root).href);
const json = f => JSON.parse(readFileSync(new URL(f, root)));
const {
    components,
    firstState: { off },
} = json('dist/contract.json');
const api = json('docs/node_modules/@zag-js/docs/data/api.json');
const { createCollector } = await load('dist/ssr.js');
let seed = +(process.argv[4] ?? 7);
// mulberry32
const rnd = () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = a => a[Math.floor(rnd() * a.length)];
const kebab = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const POOL = { collection: ['a', 'b', 'c'] };
const DATES = ['2026-12-01', '2026-12-10', '2026-12-24', '2026-12-31', '2027-02-01'];
// the arguments of a getter that takes more than a value, by component and part
const ARGS = {
    button: { indicator: { value: ['idle', 'loading', 'disabled'] } },
    datePicker: {
        view: { view: ['day', 'month', 'year'] },
        viewTrigger: { view: ['day', 'month', 'year'] },
    },
    field: { indicator: { type: ['required', 'invalid', 'valid', 'validating'] } },
    floatingPanel: { stageTrigger: { stage: ['default', 'minimized', 'maximized'] } },
    form: { indicator: { value: ['ready', 'submitting', 'success', 'error', 'invalid'] } },
    navigationMenu: { link: { current: [true, false, undefined] } },
    timer: { actionTrigger: { action: ['start', 'pause', 'resume', 'reset', 'restart'] } },
};
const TEXT = {
    disabled: 'boolean',
    invalid: 'boolean',
    readOnly: 'boolean',
    required: 'boolean',
    defaultValue: 'string',
    maxLength: 'number',
    maxLengthBehavior: '"block" | "warn" | "invalid"',
};
// the props of our own components, which Zag's docs do not have
const OWN = {
    button: { disabled: 'boolean', loading: 'boolean', focusableWhenDisabled: 'boolean' },
    field: { disabled: 'boolean', invalid: 'boolean', readOnly: 'boolean', required: 'boolean' },
    input: TEXT,
    textarea: TEXT,
};
const valuesOf = t => {
    if (t.startsWith('DateValue[]')) return [[], ...DATES.map(date => [date])];
    if (t.startsWith('DateValue')) return DATES;
    if (t.startsWith('string[]'))
        return [[], ['a'], ['b'], ['a', 'b'], ['b', 'c'], ['a', 'b', 'c'], ['zz']];
    if (t.startsWith('number[]')) return [[], [50], [20, 80], [0], [100], [10, 20, 90]];
    return t
        .replace(/ \| undefined$/, '')
        .split(' | ')
        .flatMap(
            o =>
                ({
                    boolean: [true, false],
                    CheckedState: [true, false, 'indeterminate'],
                    number: [0, 1, 2, 3, 7, 50, 99, 1.5],
                    string: t.includes('number') ? ['a'] : ['', 'a', 'b', 'c', 'zz'],
                    DateView: ['day', 'month', 'year'],
                })[o] ?? (/^"[^"]+"$/.test(o) ? [JSON.parse(o)] : [])
        );
};
const propOf = (p, n) => (n in p ? p[n] : p['default' + n[0].toUpperCase() + n.slice(1)]);
const OPERATORS = {
    above: (a, b) => a > b,
    atLeast: (a, b) => a >= b,
    below: (a, b) => a < b,
    atMost: (a, b) => a <= b,
};
const num = v => (typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN);
const filled = v => (Array.isArray(v) ? v.length > 0 : v === 0 || Boolean(v));
const holds = (c, p, a) => {
    if (c.any || c.all) return on(c, p, a);
    for (const [name, compare] of Object.entries(OPERATORS)) {
        if (!(name in c)) continue;
        const left = c.length
            ? (propOf(p, c.length)?.length ?? 0)
            : num(c.prop ? propOf(p, c.prop) : a[c.item]);
        return compare(left, typeof c[name] === 'number' ? c[name] : num(propOf(p, c[name])));
    }
    let r;
    if ('item' in c || 'prop' in c) {
        const v = a[c.item] ?? (c.prop && propOf(p, c.prop));
        r = 'is' in c ? v === c.is : filled(v);
    } else {
        const v = propOf(p, c.valueIn) ?? [];
        r = (Array.isArray(v) ? v : [v]).map(String).includes(String(a.value));
    }
    return c.not ? !r : r;
};
const on = (w, p, a) =>
    w.any ? w.any.some(c => holds(c, p, a)) : w.all.every(c => holds(c, p, a));
let checked = 0;
const wrong = new Map();
const wrongRules = new Set();
let rules = 0;
for (const x of Object.values(components))
    for (const p of Object.values(x.parts))
        for (const a of Object.values(p.firstState)) if (a.when || a.oneOf) rules++;
for (const [name, comp] of Object.entries(components)) {
    const mod = await load('dist/' + comp.module.replace('html-primitives/', '') + '.js');
    const Ctor = Object.values(mod).find(
        c => typeof c === 'function' && c.componentName === name && c.ssr
    );
    const types = Object.fromEntries(
        Object.entries(api[kebab(name)]?.context ?? {}).map(([k, v]) => [k, v.type])
    );
    Object.assign(types, OWN[name]);
    const names = Object.keys({ ...comp.props, ...OWN[name] }).filter(
        k => k !== 'id' && k !== 'collection' && k !== 'ids' && valuesOf(types[k] ?? '').length
    );
    // every other prop is one a rule reads: they matter most, and most in company
    const state = s => s.replace(/^default([A-Z])/, (_, c) => c.toLowerCase());
    const text = JSON.stringify(Object.values(comp.parts).map(part => part.firstState));
    const read = names.filter(k => text.includes(`:"${state(k)}"`));
    for (let i = 0; i < RUNS; i++) {
        const props = {};
        const n = 1 + Math.floor(rnd() * 4);
        for (let j = 0; j < n && names.length; j++) {
            const k = pick(read.length && rnd() < 0.5 ? read : names);
            if (Object.keys(props).some(o => state(o) === state(k))) continue;
            props[k] = pick(valuesOf(types[k]));
        }
        if (comp.props && 'collection' in comp.props)
            props.collection = {
                items: POOL.collection.map(v => ({
                    value: v,
                    label: v.toUpperCase(),
                    ...(rnd() < 0.2 && { disabled: true }),
                })),
            };
        if (comp.props?.count && props.count == null)
            props.count = 'pageSize' in comp.props ? 100 : 3;
        if (comp.props && 'panels' in comp.props) props.panels = [{ id: 'a' }, { id: 'b' }];
        // a range that is none, and what the machine takes where nothing is passed
        const all = { ...comp.defaults, ...props };
        if (num(all.min ?? 0) >= num(all.max ?? 100)) continue;
        // now and then a value next to its limit, or none
        if (name === 'progress' && rnd() < 0.1) props.value = all.value = null;
        let api_;
        try {
            api_ = Ctor.ssr(createCollector(), props);
        } catch {
            continue;
        }
        for (const [part, { firstState, keys, item }] of Object.entries(comp.parts)) {
            if (typeof api_[part] !== 'function') continue;
            const val = pick(
                /number/.test(types.value ?? types.page ?? '') ? [1, 2, 3, 50] : ['a', 'b', 'c']
            );
            const args = {};
            if (keys.includes('value')) args.value = val;
            if (keys.includes('index')) args.index = pick([0, 1, 2, 3]);
            const it = props.collection?.items.find(e => e.value === val);
            if (it?.disabled) args.disabled = true;
            if (keys.includes('type') || item?.includes('type')) args.type = 'checkbox';
            for (const f of ['disabled', 'checked', 'invalid'])
                if (item?.includes(f) && (f === 'checked' || (!it && rnd() < 0.4)))
                    args[f] = rnd() < 0.6;
            for (const [k, all] of Object.entries(ARGS[name]?.[part] ?? {})) args[k] = pick(all);
            let html;
            try {
                html = api_[part](
                    props.collection && keys.includes('value') ? { ...args, item: it } : args
                );
            } catch {
                continue;
            }
            for (const [attr, r] of Object.entries(firstState)) {
                if (!r.when && !r.oneOf) continue;
                checked++;
                const v = html[attr];
                const isOff = x => x === undefined || off.includes(x) || x === r.off;
                const one = r.oneOf?.filter(o => on(o.when, all, args)).map(o => o.value);
                const want = r.oneOf
                    ? isOff(v) && !r.oneOf.some(o => o.value === v)
                        ? ''
                        : v
                    : r.value && off.includes(r.value)
                      ? v === r.value
                      : !isOff(v);
                const have = one ? one.join() : on(r.when, all, args);
                if (want !== have) {
                    const k = `${name}.${part}[${attr}]`;
                    wrongRules.add(k);
                    const c = { ...props };
                    delete c.collection;
                    const e = wrong.get(k) ?? { n: 0, ex: [] };
                    e.n++;
                    const size = JSON.stringify(c).length;
                    if (!e.best || size < e.size) {
                        e.best = `${JSON.stringify(c)} ${JSON.stringify(args)} zag=${v} rule=${JSON.stringify(r.when ?? r.oneOf)}`;
                        e.size = size;
                    }
                    wrong.set(k, e);
                }
            }
        }
    }
}
console.log(`${checked} checks, ${rules} rules, ${wrongRules.size} rules wrong somewhere`);
for (const [k, e] of wrong) console.log(k, 'x' + e.n, e.best);
process.exit(wrong.size > 0 ? 1 : 0);
