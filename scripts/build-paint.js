// dist/paint/fragments.json: every paint function and the runtime, built once with code splitting,
// each chunk turned into a fragment of one shared scope. A collector joins the fragments a page
// needs into one inline script, see src/paint/compose.ts: shared code ships once per page.
//
// A chunk `import{a as e}from"./x.js";…;export{n as b}` becomes
// `m[1]=(()=>{const{a:e}=m[0];…;return{b:n}})();`, a component's entry an expression returning its
// paint function.

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';
import { parseAst } from 'rolldown/parseAst';

/** Builds the fragments of the paint code, see the top of this file. */
export async function buildFragments() {
    const camelCase = name => name.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
    const painted = readdirSync('src/components').filter(name =>
        readdirSync(`src/components/${name}`).includes(`${name}.paint.ts`)
    );
    const files = Object.fromEntries(
        painted.map(name => [camelCase(name), resolve(`src/components/${name}/${name}.paint.ts`)])
    );
    // a page rendered with state needs only what the browser measures: <name>.browser.ts, its own entry
    const measuring = Object.fromEntries(
        painted
            .filter(name => existsSync(`src/components/${name}/${name}.browser.ts`))
            .map(name => [camelCase(name), resolve(`src/components/${name}/${name}.browser.ts`)])
    );

    const { output } = await build({
        input: {
            runtime: 'src/paint/page.ts',
            ...Object.fromEntries(Object.keys(files).map(name => [name, `paint:${name}`])),
            ...Object.fromEntries(
                Object.keys(measuring).map(name => [`${name}.browser`, `browser:${name}`])
            ),
        },
        platform: 'browser',
        logLevel: 'warn',
        write: false,
        output: { format: 'esm', minify: true, chunkFileNames: '[name]-[hash].js' },
        plugins: [
            {
                // only `paint`: the `checks` next to it are for the tests
                name: 'paint-entries',
                resolveId: id => (/^(paint|browser):/.test(id) ? `\0${id}` : null),
                load(id) {
                    const [, kind, name] = id.match(/^\0(paint|browser):(.+)$/) ?? [];
                    return kind
                        ? `export { ${kind} } from ${JSON.stringify((kind === 'paint' ? files : measuring)[name])};`
                        : null;
                },
            },
        ],
    });

    const chunks = output.filter(file => file.type === 'chunk');
    const idOf = new Map(
        chunks.filter(chunk => !isComponent(chunk)).map((chunk, id) => [chunk.fileName, id])
    );
    function isComponent(chunk) {
        return chunk.isEntry && chunk.name !== 'runtime';
    }

    function fragment(chunk) {
        const { code } = chunk;
        const ast = parseAst(code);
        const deps = [];
        const imports = [];
        const exports = [];
        let body = '';
        let at = 0;
        for (const node of ast.body) {
            if (node.type === 'ImportDeclaration') {
                const id = idOf.get(node.source.value.replace(/^\.\//, ''));
                if (id === undefined)
                    throw new Error(`${chunk.fileName}: unknown import ${node.source.value}`);
                deps.push(id);
                const names = node.specifiers.map(spec => {
                    if (spec.type !== 'ImportSpecifier')
                        throw new Error(`${chunk.fileName}: ${spec.type}`);
                    const imported = spec.imported.name ?? spec.imported.value;
                    return imported === spec.local.name
                        ? imported
                        : `${imported}:${spec.local.name}`;
                });
                if (names.length) imports.push(`{${names.join(',')}}=m[${id}]`);
            } else if (node.type === 'ExportNamedDeclaration' && !node.declaration) {
                // `export{n as start}from"./x.js"`: a binding of another chunk
                const from = node.source && idOf.get(node.source.value.replace(/^\.\//, ''));
                if (from !== undefined && from !== null) deps.push(from);
                for (const spec of node.specifiers) {
                    const exported = spec.exported.name ?? spec.exported.value;
                    const local =
                        from !== undefined && from !== null
                            ? `m[${from}].${spec.local.name}`
                            : spec.local.name;
                    exports.push(exported === local ? exported : `${exported}:${local}`);
                }
            } else if (/^Export|^Import/.test(node.type)) {
                throw new Error(
                    `${chunk.fileName}: ${node.type} is not handled: ${code.slice(node.start, node.end).slice(0, 120)} ${JSON.stringify(Object.keys(node))}`
                );
            } else {
                continue;
            }
            body += code.slice(at, node.start);
            at = node.end;
        }
        body += code.slice(at);
        // annotations for a bundler, of no use in a page
        body = body.trim().replace(/;$/, '').replaceAll('/* @__PURE__ */ ', '');
        const head = imports.length ? `const${imports.join(',')};` : '';
        if (isComponent(chunk)) {
            // a paint function, or a browser step alone as one: `{browser}`
            const [exported] = exports;
            const local = exported.includes(':') ? exported.split(':')[1] : exported;
            const value = chunk.name.endsWith('.browser') ? `{browser:${local}}` : local;
            return { code: `(()=>{${head}${body};return ${value}})()`, deps };
        }
        return {
            code: `m[${idOf.get(chunk.fileName)}]=(()=>{${head}${body};return{${exports.join(',')}}})();`,
            deps,
        };
    }

    // `start` of the runtime entry, which only passes on a binding of the chunk it shares with the rest
    const entry = chunks.find(chunk => chunk.name === 'runtime');
    const [, startName, startChunk] =
        entry.code.match(/export\s*\{\s*(\w+) as start\s*\}\s*from\s*"\.\/([^"]+)"/) ?? [];
    if (!startChunk) throw new Error('runtime.js: expected `export{x as start}from"./chunk.js"`');
    const fragments = {
        runtime: { chunk: idOf.get(startChunk), start: startName },
        chunks: {},
        components: {},
    };
    const browsers = {};
    for (const chunk of chunks) {
        const { code, deps } = fragment(chunk);
        if (chunk === entry) continue;
        if (!isComponent(chunk)) fragments.chunks[idOf.get(chunk.fileName)] = { code, deps };
        else if (chunk.name.endsWith('.browser'))
            browsers[chunk.name.slice(0, -'.browser'.length)] = { code, deps };
        else fragments.components[chunk.name] = { code, deps };
    }
    for (const [name, browser] of Object.entries(browsers))
        fragments.components[name].browser = browser;
    return fragments;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const fragments = await buildFragments();
    mkdirSync('dist/paint', { recursive: true });
    writeFileSync('dist/paint/fragments.json', JSON.stringify(fragments));
    console.log(
        `dist/paint/fragments.json: ${Object.keys(fragments.chunks).length} chunks, ${Object.keys(fragments.components).length} components`
    );
}
