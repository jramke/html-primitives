// Builds paint functions into fragments of one shared scope, which a collector joins into the paint
// script of a page, see `composePaint()`. The package builds its own with it into
// `@croquis/ui/paint/fragments.json`; you build the paint functions of your own components with it.
//
// Every module is built at once with code splitting. A chunk `import{a as e}from"./x.js";…;export{n as b}`
// becomes `m[1]=(()=>{const{a:e}=m[0];…;return{b:n}})();`, a component's entry an expression that returns
// its paint function. Node only: it needs `rolldown`.

import { resolve } from 'node:path';
import { build, type OutputChunk } from 'rolldown';
import { parseAst } from 'rolldown/parseAst';
import type { PaintFragment, PaintFragments } from './paint/compose';

// the entry of the runtime: a name no component can have, it is no camelCase name
const RUNTIME = 'croquis-runtime';

/** The modules of one component's paint step. */
export interface PaintModules {
    /** A module that exports `paint`, a `Paint`. */
    paint: string;
    /**
     * A module that exports `browser` alone, what the paint function measures in the browser: for a page
     * the server renders with state, which needs nothing else.
     */
    browser?: string;
}

/** What `buildPaintFragments()` builds. */
export interface BuildPaintOptions {
    /** The paint modules of each component, by the name it hydrates under: `{ counter: './counter.paint.ts' }`. */
    components: Record<string, string | PaintModules>;
    /** @internal A module that exports `start`: the runtime, which only the package's fragments hold. */
    runtime?: string;
}

/**
 * Builds the paint functions of your components into fragments, for `composePaint()` and
 * `collector.paintScript()` next to the package's: `collector.paintScript([fragments, yours])`. Write the
 * result to a JSON file at build time, as the package does with its own.
 *
 * @example
 * ```ts
 * import { buildPaintFragments } from '@croquis/ui/build';
 *
 * const fragments = await buildPaintFragments({ components: { counter: './src/counter.paint.ts' } });
 * writeFileSync('src/paint.json', JSON.stringify(fragments));
 * ```
 */
export async function buildPaintFragments(options: BuildPaintOptions): Promise<PaintFragments> {
    const modules = Object.fromEntries(
        Object.entries(options.components).map(([name, value]) => [
            name,
            typeof value === 'string'
                ? { paint: resolve(value) }
                : { paint: resolve(value.paint), browser: value.browser && resolve(value.browser) },
        ])
    ) as Record<string, PaintModules>;
    const measuring = Object.keys(modules).filter(name => modules[name].browser);

    const { output } = await build({
        input: {
            ...(options.runtime ? { [RUNTIME]: resolve(options.runtime) } : {}),
            ...Object.fromEntries(Object.keys(modules).map(name => [name, `paint:${name}`])),
            ...Object.fromEntries(measuring.map(name => [`${name}.browser`, `browser:${name}`])),
        },
        platform: 'browser',
        logLevel: 'warn',
        write: false,
        output: {
            format: 'esm',
            minify: true,
            chunkFileNames: '[name]-[hash].js',
            entryFileNames: '[name].js',
        },
        plugins: [
            {
                // only `paint` and `browser`: what else a module exports, such as its `checks`, stays out
                name: 'paint-entries',
                resolveId: (id: string) => (/^(paint|browser):/.test(id) ? `\0${id}` : null),
                load(id: string) {
                    const [, kind, name] = id.match(/^\0(paint|browser):(.+)$/) ?? [];
                    return kind
                        ? `export { ${kind} } from ${JSON.stringify(modules[name][kind as 'paint'])};`
                        : null;
                },
            },
        ],
    });

    const chunks = output.filter(file => file.type === 'chunk');
    const idOf = new Map(
        chunks.filter(chunk => !isComponent(chunk)).map((chunk, id) => [chunk.fileName, id])
    );
    function isComponent(chunk: OutputChunk) {
        return chunk.isEntry && chunk.name !== RUNTIME;
    }

    function fragment(chunk: OutputChunk): PaintFragment {
        const { code } = chunk;
        const ast = parseAst(code) as any;
        const deps: number[] = [];
        const imports: string[] = [];
        const exports: string[] = [];
        let body = '';
        let at = 0;
        for (const node of ast.body) {
            if (node.type === 'ImportDeclaration') {
                const id = idOf.get(String(node.source.value).replace(/^\.\//, ''));
                if (id === undefined)
                    throw new Error(`${chunk.fileName}: unknown import ${node.source.value}`);
                deps.push(id);
                const names = node.specifiers.map((spec: any) => {
                    if (spec.type !== 'ImportSpecifier')
                        throw new Error(`${chunk.fileName}: ${spec.type}`);
                    const imported: string = spec.imported.name ?? spec.imported.value;
                    return imported === spec.local.name
                        ? imported
                        : `${imported}:${spec.local.name}`;
                });
                if (names.length) imports.push(`{${names.join(',')}}=m[${id}]`);
            } else if (node.type === 'ExportNamedDeclaration' && !node.declaration) {
                // `export{n as start}from"./x.js"`: a binding of another chunk
                const from =
                    node.source && idOf.get(String(node.source.value).replace(/^\.\//, ''));
                if (from !== undefined && from !== null) deps.push(from);
                for (const spec of node.specifiers) {
                    const exported: string = spec.exported.name ?? spec.exported.value;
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
            const [exported = ''] = exports;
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
    const entry = chunks.find(chunk => chunk.name === RUNTIME);
    const fragments: PaintFragments = { chunks: {}, components: {} };
    if (entry) {
        const [, startName, startChunk] =
            entry.code.match(/export\s*\{\s*(\w+) as start\s*\}\s*from\s*"\.\/([^"]+)"/) ?? [];
        if (!startChunk) throw new Error('runtime: expected `export{x as start}from"./chunk.js"`');
        fragments.runtime = { chunk: idOf.get(startChunk)!, start: startName };
    }
    const browsers: Record<string, PaintFragment> = {};
    for (const chunk of chunks) {
        const { code, deps } = fragment(chunk);
        if (chunk === entry) continue;
        if (!isComponent(chunk)) fragments.chunks[idOf.get(chunk.fileName)!] = { code, deps };
        else if (chunk.name.endsWith('.browser'))
            browsers[chunk.name.slice(0, -'.browser'.length)] = { code, deps };
        else fragments.components[chunk.name] = { code, deps };
    }
    for (const [name, browser] of Object.entries(browsers))
        fragments.components[name] = { ...fragments.components[name], browser };
    return fragments;
}
