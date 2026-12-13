// dist/paint.js: the paint script of index.html, joined from the fragments of the library for the
// components its hydration data names. A server's collector does this for every page it renders.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { composePaint, paintPlan } from 'vanilla-primitives/ssr';

const fragments = JSON.parse(
    readFileSync(
        createRequire(import.meta.url).resolve('vanilla-primitives/paint/fragments.json'),
        'utf8'
    )
);
const [, json] = readFileSync('index.html', 'utf8').match(
    /<script type="application\/json" data-vanilla-primitives>([\s\S]*?)<\/script>/
);
writeFileSync('dist/paint.js', composePaint(fragments, paintPlan(JSON.parse(json))));
