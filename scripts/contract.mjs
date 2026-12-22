#!/usr/bin/env node
// Writes dist/contract.json, the contract of every component, and dist/contract-cases.json, what Zag
// renders for them, from the build: `pnpm build` runs it.
// What it holds is documented in docs/src/content/contract.mdx.

import { states } from './contract-states.mjs';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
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
const pascal = part => part[0].toUpperCase() + part.slice(1);
const kebab = name => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const docs = component => ({
    attribute: (part, attr) => attributes[kebab(component)]?.[pascal(part)]?.[attr] || undefined,
    props: () =>
        Object.fromEntries(
            Object.entries(api[kebab(component)]?.context ?? {}).map(([name, { type }]) => [
                name,
                type,
            ])
        ),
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
