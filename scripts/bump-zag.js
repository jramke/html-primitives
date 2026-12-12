#!/usr/bin/env node
// Moves every @zag-js package to one version, pinned exactly: `pnpm run bump-zag [version]`. Without
// a version, the latest of @zag-js/core on the dist-tag `next`, the line this package follows.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const packageUrl = new URL('../package.json', import.meta.url);
const dependencies = JSON.parse(readFileSync(packageUrl, 'utf8')).dependencies ?? {};
const zag = Object.keys(dependencies).filter(name => name.startsWith('@zag-js/'));

const target =
    process.argv[2] ??
    execFileSync('npm', ['view', '@zag-js/core@next', 'version'], { encoding: 'utf8' }).trim();

const outdated = zag.filter(name => dependencies[name] !== target);
if (outdated.length === 0) {
    console.log(`Every @zag-js package is at ${target} already.`);
    process.exit(0);
}

console.log(`${outdated.length} of ${zag.length} @zag-js packages -> ${target}\n`);
// execFileSync: the version comes from the command line and must not reach a shell
execFileSync(
    'pnpm',
    ['add', '--workspace-root', '--save-exact', ...zag.map(name => `${name}@${target}`)],
    {
        stdio: 'inherit',
    }
);
console.log(`\nAll @zag-js packages are at ${target}. Run the tests and the examples.`);
