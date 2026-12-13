// @vitest-environment node
import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

// A server imports the components to render them: no module may touch the DOM when it loads.
const entries = [
    ...readdirSync(new URL('../src', import.meta.url))
        .filter(file => file.endsWith('.ts'))
        .map(file => file.slice(0, -3)),
    ...readdirSync(new URL('../src/components', import.meta.url)).map(
        name => `components/${name}/${name}`
    ),
];

it.each(entries)('%s imports without a DOM', async entry => {
    expect(typeof document).toBe('undefined');
    const url = new URL(`../src/${entry}.ts`, import.meta.url).href;
    await expect(import(/* @vite-ignore */ url)).resolves.toBeDefined();
});
