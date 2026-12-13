// The paint snippets go inline into every page, before anything shows: a page waits for their
// bytes. Fails when the runtime or a component's snippet grows past its budget, gzipped. Run it
// after `pnpm build`.

import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = { runtime: 1536, component: 3584 };

let over = false;
for (const file of readdirSync('dist/paint')
    .filter(file => file.endsWith('.js'))
    .sort()) {
    const size = gzipSync(readFileSync(`dist/paint/${file}`), { level: 9 }).length;
    const budget = file === 'runtime.js' ? BUDGET.runtime : BUDGET.component;
    over ||= size > budget;
    console.log(
        `${size > budget ? '✗' : ' '} ${file.padEnd(24)} ${String(size).padStart(5)} / ${budget} B`
    );
}
if (over) {
    console.error(
        'A paint snippet is over its budget: move work to the component, or raise the budget on purpose.'
    );
    process.exit(1);
}
