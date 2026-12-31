// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { build, type Rollup } from 'vite';
import { expect, it } from 'vitest';

const index = fileURLToPath(new URL('../src/index.ts', import.meta.url));

async function bundle(nodeEnv: string): Promise<string> {
    const { output } = (await build({
        configFile: false,
        logLevel: 'error',
        define: { 'process.env.NODE_ENV': JSON.stringify(nodeEnv) },
        plugins: [
            {
                name: 'entry',
                resolveId: id => (id === 'entry' ? '\0entry' : null),
                load: id =>
                    id === '\0entry'
                        ? `import { mountAll } from ${JSON.stringify(index)}; mountAll('bar', () => {});`
                        : null,
            },
        ],
        build: { write: false, rolldownOptions: { input: 'entry' } },
    })) as Rollup.RollupOutput;
    return output.map(file => (file.type === 'chunk' ? file.code : '')).join('');
}

it('leaves the checks of debug() out of a production build', async () => {
    const warning = 'looked different before it mounted';
    expect(await bundle('development')).toContain(warning);
    expect(await bundle('production')).not.toContain(warning);
});
