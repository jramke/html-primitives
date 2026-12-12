// @vitest-environment node
import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

// A server imports the components to render them: no module may touch the DOM when it loads.
const entries = readdirSync(new URL('../src', import.meta.url)).filter(file =>
    file.endsWith('.ts')
);

it.each(entries)('%s imports without a DOM', async file => {
    expect(typeof document).toBe('undefined');
    await expect(import(`../src/${file}`)).resolves.toBeDefined();
});
