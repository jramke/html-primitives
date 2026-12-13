// The paint script goes inline into every page, before anything shows: a page waits for its bytes.
// Fails when the runtime, or what one component adds to a page, grows past its budget, gzipped.
// Run it after `pnpm build`.

import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = { runtime: 1536, component: 3584 };

const fragments = JSON.parse(readFileSync('dist/paint/fragments.json', 'utf8'));
const gz = code => gzipSync(code, { level: 9 }).length;
// the chunks a piece needs, each once, as composePaint() joins them
const chunksOf = (deps, seen = new Set()) => {
    for (const id of deps) {
        if (seen.has(id)) continue;
        chunksOf(fragments.chunks[id].deps, seen);
        seen.add(id);
    }
    return seen;
};
const join = ids => [...ids].map(id => fragments.chunks[id].code).join('');
const runtime = chunksOf([fragments.runtime.chunk]);
const base = gz(join(runtime));

const rows = [['runtime', base, BUDGET.runtime]];
for (const [name, fragment] of Object.entries(fragments.components)) {
    for (const [label, piece] of [
        [name, fragment],
        [`${name} (browser step)`, fragment.browser],
    ]) {
        if (!piece) continue;
        const ids = chunksOf(piece.deps, new Set(runtime));
        rows.push([label, gz(join(ids) + piece.code) - base, BUDGET.component]);
    }
}
let over = false;
for (const [label, size, budget] of rows) {
    over ||= size > budget;
    console.log(
        `${size > budget ? '✗' : ' '} ${label.padEnd(30)} ${String(size).padStart(5)} / ${budget} B`
    );
}
if (over) {
    console.error('Over budget: move work to the component, or raise the budget on purpose.');
    process.exit(1);
}
