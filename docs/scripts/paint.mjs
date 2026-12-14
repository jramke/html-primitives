// src/generated/paint.json: the paint functions of the components the docs define themselves, next to
// the package's in the middleware. As you would build yours, see /custom-components.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildPaintFragments } from '@croquis/ui/build';

const fragments = await buildPaintFragments({
    components: { counter: 'src/demos/counter/counter.paint.ts' },
});
mkdirSync('src/generated', { recursive: true });
writeFileSync('src/generated/paint.json', JSON.stringify(fragments));
