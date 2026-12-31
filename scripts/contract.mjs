#!/usr/bin/env node
// Writes dist/contract.json, the contract of every component, and dist/contract-cases.json, what Zag
// renders for them, from the build: `pnpm build` runs it.
// What it holds is documented in docs/src/content/contract.mdx.

import { states, types as ownTypes } from './contract-states.mjs';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';

const root = new URL('../', import.meta.url);
const pascal = part => part[0].toUpperCase() + part.slice(1);
const kebab = name => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

// `--branches [component …]`: V8 counts what runs, from before the machines are loaded
const flag = process.argv.indexOf('--branches');
const only = flag < 0 ? [] : process.argv.slice(flag + 1).filter(arg => !arg.startsWith('-'));
let coverage;
if (flag >= 0) {
    coverage = new Session();
    coverage.connect();
    await coverage.post('Profiler.enable');
    await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
}

const { createContract } = await import(new URL('dist/contract.js', root).href);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

const classes = [];
for (const name of readdirSync(new URL('src/components', root))) {
    const module = await import(new URL(`dist/${name}.js`, root).href);
    for (const Ctor of Object.values(module)) {
        if (typeof Ctor === 'function' && Ctor.componentName && typeof Ctor.ssr === 'function') {
            classes.push({ module: `html-primitives/${name}`, Ctor });
        }
    }
}

// what Zag's docs say: a dev dependency of the docs site, the contract does without
const read = file => {
    const url = new URL(`docs/node_modules/@zag-js/docs/data/${file}`, root);
    return existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : {};
};
const [attributes, api] = [read('data-attr.json'), read('api.json')];
const docs = component => ({
    attribute: (part, attr) => attributes[kebab(component)]?.[pascal(part)]?.[attr] || undefined,
    props: () => ({
        ...Object.fromEntries(
            Object.entries(api[kebab(component)]?.context ?? {}).map(([name, { type }]) => [
                name,
                type,
            ])
        ),
        ...ownTypes[component],
    }),
    states: () => states[component],
});

const { contract, cases, untried } = createContract(classes, pkg.version, docs);
writeFileSync(new URL('dist/contract.json', root), JSON.stringify(contract, null, 2) + '\n');
writeFileSync(new URL('dist/contract-cases.json', root), JSON.stringify(cases) + '\n');
console.log(`dist/contract.json: ${Object.keys(contract.components).length} components`);
console.log(`dist/contract-cases.json: ${cases.cases.length} instances`);
if (process.argv.includes('--untried')) {
    // texts, ids and places: none of them is in the first state
    const known = new Set(['ids', 'translations', 'positioning', 'formatOptions', 'dir']);
    for (const [component, all] of Object.entries(untried)) {
        const props = all.filter(prop => !known.has(prop));
        if (props.length === 0) continue;
        const types = contract.components[component].props;
        console.log(
            `${component}: ${props.map(p => `${p} (${types[p] || 'no type'})`).join(', ')}`
        );
    }
}
if (coverage) {
    const { result } = await coverage.post('Profiler.takePreciseCoverage');
    coverage.disconnect();
    const names = only.length > 0 ? only.map(kebab) : readdirSync(new URL('src/components', root));
    const unknown = names.filter(name => !existsSync(new URL(`src/components/${name}`, root)));
    if (unknown.length > 0) throw new Error(`No component ${unknown.join(', ')}.`);
    const shown = new Set(contract.firstState.attributes);
    let count = 0;
    for (const { url, functions } of result) {
        // the package of the machine, or the module of a component of our own and its chunks
        const file = decodeURIComponent(url).split('/').slice(-3).join('/');
        const name = names.find(
            one =>
                url.includes(`/@zag-js/${one}/dist/`) ||
                (url.startsWith(new URL('dist/', root).href) &&
                    new RegExp(`/${one}(\\.[\\w-]+)?\\.js$`).test(url))
        );
        // ids, styles and the queries of the DOM are not in the first state
        if (!name || /\.dom\.mjs$|style\.mjs$/.test(url)) continue;
        const source = readFileSync(new URL(url), 'utf8');
        // a function that never ran is an event handler, or needs the browser
        const ran = functions.filter(({ ranges }) => ranges[0].count > 0);
        for (const { functionName, ranges } of ran) {
            for (const { startOffset, endOffset, count: times } of ranges.slice(1)) {
                if (times > 0 || /^get\w*(Id|Style)$/.test(functionName)) continue;
                const line = source.slice(source.lastIndexOf('\n', startOffset - 1) + 1);
                const attr = /^\s*"?([\w-]+)"?: /.exec(line)?.[1];
                // an id, a label or a style: not in the first state
                if (/^get\w+Props$/.test(functionName) && attr && !shown.has(attr)) continue;
                count++;
                const at = source.slice(0, startOffset).split('\n').length;
                const before = line.slice(
                    0,
                    startOffset - source.lastIndexOf('\n', startOffset - 1) - 1
                );
                const branch = source.slice(startOffset, endOffset).trim().split('\n')[0];
                console.log(`${file}:${at} ${functionName}: ${before.trim()} >>${branch}<<`);
            }
        }
    }
    console.log(`${count} branches no state ran`);
}
