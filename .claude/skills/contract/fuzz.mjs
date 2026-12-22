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
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const kebab = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const POOL = { collection: ['a', 'b', 'c'] };
const valuesOf = t => {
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
                    number: [0, 1, 2, 3, 7, 50, 99],
                    string: t.includes('number') ? ['a'] : ['', 'a', 'b', 'c', 'zz'],
                    DateView: ['day', 'month', 'year'],
                })[o] ?? (/^"[^"]+"$/.test(o) ? [JSON.parse(o)] : [])
        );
};
const propOf = (p, n) => p[n] ?? p['default' + n[0].toUpperCase() + n.slice(1)];
const filled = v => (Array.isArray(v) ? v.length > 0 : v === 0 || Boolean(v));
const holds = (c, p, a) => {
    let r;
    if ('item' in c) r = filled(a[c.item] ?? (c.prop && propOf(p, c.prop)));
    else if ('prop' in c) r = filled(propOf(p, c.prop));
    else {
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
        for (const a of Object.values(p.firstState)) if (a.when) rules++;
for (const [name, comp] of Object.entries(components)) {
    const mod = await load('dist/' + comp.module.replace('html-primitives/', '') + '.js');
    const Ctor = Object.values(mod).find(
        c => typeof c === 'function' && c.componentName === name && c.ssr
    );
    const types = Object.fromEntries(
        Object.entries(api[kebab(name)]?.context ?? {}).map(([k, v]) => [k, v.type])
    );
    const names = Object.keys(comp.props ?? {}).filter(
        k => k !== 'id' && k !== 'collection' && k !== 'ids' && valuesOf(types[k] ?? '').length
    );
    for (let i = 0; i < RUNS; i++) {
        const props = {};
        const n = 1 + Math.floor(rnd() * 4);
        for (let j = 0; j < n && names.length; j++) {
            const k = pick(names);
            const state = s => s.replace(/^default([A-Z])/, (_, c) => c.toLowerCase());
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
            if (keys.includes('index')) args.index = pick([0, 1]);
            const it = props.collection?.items.find(e => e.value === val);
            if (it?.disabled) args.disabled = true;
            if (keys.includes('type') || item?.includes('type')) args.type = 'checkbox';
            for (const f of ['disabled', 'checked', 'invalid'])
                if (item?.includes(f) && (f === 'checked' || (!it && rnd() < 0.4)))
                    args[f] = rnd() < 0.6;
            let html;
            try {
                html = api_[part](
                    props.collection && keys.includes('value') ? { ...args, item: it } : args
                );
            } catch {
                continue;
            }
            for (const [attr, r] of Object.entries(firstState)) {
                if (!r.when) continue;
                checked++;
                const v = html[attr];
                const isOff = x => x === undefined || off.includes(x) || x === r.off;
                const want = r.value && off.includes(r.value) ? v === r.value : !isOff(v);
                const have = on(r.when, props, args);
                if (want !== have) {
                    const k = `${name}.${part}[${attr}]`;
                    wrongRules.add(k);
                    const c = { ...props };
                    delete c.collection;
                    const e = wrong.get(k) ?? { n: 0, ex: [] };
                    e.n++;
                    const size = JSON.stringify(c).length;
                    if (!e.best || size < e.size) {
                        e.best = `${JSON.stringify(c)} ${JSON.stringify(args)} zag=${v} rule=${JSON.stringify(r.when)}`;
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
