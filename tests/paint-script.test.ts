// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { paintScript } from '../src/paint-script';
import { createCollector } from '../src/ssr';
import { Tabs } from '../src/tabs';

// stand-ins for the snippets of dist/paint, named like them
const dir = mkdtempSync(join(tmpdir(), 'paint-'));
for (const [name, code] of Object.entries({
    runtime: 'RUNTIME',
    accordion: 'ACCORDION',
    tabs: 'TABS',
    select: 'SELECT</script>',
})) {
    writeFileSync(join(dir, `${name}.js`), code);
}

it('inlines the runtime and the snippets of the components a page renders without state', () => {
    const collector = createCollector();
    collector.add('accordion', { props: { id: 'faq' } });
    // rendered with state: Zag wrote its attributes, nothing to paint
    Tabs.ssr(collector, { id: 't' });
    // no paint function, so no snippet
    collector.add('numberInput', { props: { id: 'n' } });
    // inside a <template>: cloned and mounted later, never painted
    collector.add('select', { props: { id: 's' }, stencil: true });

    expect(paintScript(collector, { dir })).toBe('<script>RUNTIME\nACCORDION</script>');
});

it('gives a page with nothing to paint no script at all', () => {
    const collector = createCollector();
    Tabs.ssr(collector, { id: 't' });
    collector.add('numberInput', { props: { id: 'n' } });
    expect(paintScript(collector, { dir })).toBe('');
});

it('keeps a snippet from closing the script element', () => {
    const collector = createCollector();
    collector.add('select', { props: { id: 's' } });
    const script = paintScript(collector, { dir });
    expect(script).toBe('<script>RUNTIME\nSELECT<\\/script></script>');
    expect(script.match(/<\/script>/g)).toHaveLength(1);
});
