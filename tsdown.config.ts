import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type UserConfig } from 'tsdown';

const components = readdirSync('src/components');
const camelCase = (name: string) =>
    name.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase());
const painted = components.filter(name =>
    readdirSync(`src/components/${name}`).includes(`${name}.paint.ts`)
);

// a classic script for the head, minified, with nothing to import
const classic = (name: string, entry: string, outDir: string): UserConfig => ({
    entry: { [name]: entry },
    format: 'iife',
    platform: 'browser',
    dts: false,
    minify: true,
    outDir,
    clean: false,
    outputOptions: { entryFileNames: '[name].js' },
});

// dist/paint/<component>.js: the paint function of a component, adding itself to the runtime
const snippet = (name: string): UserConfig => {
    const file = resolve(`src/components/${name}/${name}.paint.ts`);
    return {
        ...classic(camelCase(name), file, 'dist/paint'),
        plugins: [
            {
                name: 'add-paint',
                transform(code, id) {
                    if (id !== file) return;
                    const global = JSON.stringify(resolve('src/paint/global.ts'));
                    return `${code}\nimport { addPaint } from ${global};\naddPaint('${camelCase(name)}', paint);\n`;
                },
            },
        ],
    };
};

export default defineConfig([
    // The entries of the package, served by the `./*` export: `vanilla-primitives/tabs` is
    // src/components/tabs/tabs.ts, so a new component needs no entry here.
    {
        entry: {
            index: 'src/index.ts',
            ssr: 'src/ssr.ts',
            paint: 'src/paint.ts',
            ...Object.fromEntries(
                components.map(name => [name, `src/components/${name}/${name}.ts`])
            ),
        },
        platform: 'neutral',
        dts: true,
        outDir: 'dist',
        clean: true,
    },
    // dist/paint.iife.js: every paint function in one file
    { ...classic('paint', 'src/paint/auto.ts', 'dist'), outputOptions: undefined },
    // dist/paint/runtime.js and one dist/paint/<component>.js per paint function
    classic('runtime', 'src/paint/standalone.ts', 'dist/paint'),
    ...painted.map(snippet),
]);
