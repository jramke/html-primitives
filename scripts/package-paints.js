// The paint modules of the package, for scripts/build-paint.js and the tests.
import { existsSync, readdirSync } from 'node:fs';

const camelCase = name => name.replace(/-([a-z])/g, (_, char) => char.toUpperCase());

/** The paint modules of the package: `<name>.paint.ts`, and `<name>.browser.ts` where one measures. */
export function packagePaints() {
    return Object.fromEntries(
        readdirSync('src/components')
            .filter(name => existsSync(`src/components/${name}/${name}.paint.ts`))
            .map(name => {
                const browser = `src/components/${name}/${name}.browser.ts`;
                return [
                    camelCase(name),
                    {
                        paint: `src/components/${name}/${name}.paint.ts`,
                        browser: existsSync(browser) ? browser : undefined,
                    },
                ];
            })
    );
}
