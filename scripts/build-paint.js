// dist/paint/fragments.json: the paint functions of the package and the runtime, as fragments a
// collector joins into the paint script of a page. See buildPaintFragments() in src/build.ts.

import { mkdirSync, writeFileSync } from 'node:fs';
import { buildPaintFragments } from '../src/build.ts';
import { packagePaints } from './package-paints.js';

const fragments = await buildPaintFragments({
    components: packagePaints(),
    runtime: 'src/paint/page.ts',
});
mkdirSync('dist/paint', { recursive: true });
writeFileSync('dist/paint/fragments.json', JSON.stringify(fragments));
console.log(
    `dist/paint/fragments.json: ${Object.keys(fragments.chunks).length} chunks, ${Object.keys(fragments.components).length} components`
);
