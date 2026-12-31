# Contributing

```sh
corepack enable
pnpm install
pnpm build         # tsdown into dist/
pnpm test          # vitest + jsdom, and every entry imported without a DOM
pnpm types         # tsc
pnpm sizes         # after a build: how much JavaScript each component is
pnpm lint          # oxlint
pnpm format        # oxfmt
pnpm --filter "./examples/*" build
pnpm --filter ./docs dev    # the docs site, Astro
```

Every change that users see gets a line under `## Unreleased` in `CHANGELOG.md`.

## Zag

Every `@zag-js` package is pinned to one exact version: `pnpm run bump-zag [version]` moves all of
them, to the latest `next` without a version. Then run the tests and the examples.

## Releasing

1. `pnpm run version 0.1.0-next.0` (or `major`, `minor`, `patch`) builds, sets the version in
   `package.json` and turns `## Unreleased` into the section of that version.
2. Commit as `chore: <version>` and push `main`.
3. Tag the commit with the bare version (`0.1.0-next.0`, no `v`) and push the tag.

The tag publishes to npm through trusted publishing (`npm-release.yml`), no npm token is stored: a
prerelease goes to the dist-tag of its identifier (`next`, `beta`), never to `latest`. It also
creates the GitHub release from the section of the changelog (`github-release.yml`). The tag must
be the version of `package.json`, or the publish stops.

npm only takes a trusted publisher for a package that exists, so `0.0.1` is published by hand, with
`npm login`, `pnpm build` and `npm publish`. Its tag still creates the GitHub release, but the npm
workflow fails, as the version is already there. Right before the release after it, add
`jramke/html-primitives` with the workflow `npm-release.yml` as a trusted publisher on npmjs.com: npm
drops one that publishes nothing within two days.
