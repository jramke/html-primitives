#!/usr/bin/env node
// Sets the version of the package: `pnpm run version <major|minor|patch|X.Y.Z|X.Y.Z-tag.N>`. It
// builds first, so a version is only set on code that builds. It neither commits nor tags.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const arg = process.argv[2];
const packageUrl = new URL('../package.json', import.meta.url);
const changelogUrl = new URL('../CHANGELOG.md', import.meta.url);

if (!arg) {
    console.error('Usage: pnpm run version <major|minor|patch|X.Y.Z|X.Y.Z-tag.N>');
    process.exit(1);
}

const pkg = JSON.parse(readFileSync(packageUrl, 'utf8'));
const [major, minor, patch] = pkg.version.split('-')[0].split('.').map(Number);
const next =
    {
        major: `${major + 1}.0.0`,
        minor: `${major}.${minor + 1}.0`,
        patch: `${major}.${minor}.${patch + 1}`,
    }[arg] ?? arg;

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z]+(\.[0-9A-Za-z]+)*)?$/.test(next)) {
    console.error(`"${next}" is no version: X.Y.Z or X.Y.Z-tag.N, e.g. 0.1.0-next.0.`);
    process.exit(1);
}

const changelog = readFileSync(changelogUrl, 'utf8');
if (!changelog.includes('\n## Unreleased\n')) {
    console.error('CHANGELOG.md has no "## Unreleased" section to release.');
    process.exit(1);
}

console.log(`${pkg.version} -> ${next}\n`);
execFileSync('pnpm', ['run', 'build'], { stdio: 'inherit' });

pkg.version = next;
writeFileSync(packageUrl, JSON.stringify(pkg, null, 4) + '\n');

// the release workflow takes the notes of the tag from its section, and the date below its heading
const date = new Date().toISOString().slice(0, 10);
writeFileSync(changelogUrl, changelog.replace('\n## Unreleased\n', `\n## ${next}\n\n_${date}_\n`));

console.log(
    `\nVersion ${next}: package.json and CHANGELOG.md. Commit, then tag "${next}" to publish.`
);
