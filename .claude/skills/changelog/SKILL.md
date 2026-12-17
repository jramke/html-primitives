---
name: changelog
description: 'Check whether a change to html-primitives needs an entry in CHANGELOG.md and write it. Invoke before every commit or PR that touches src/, and when asked to update the changelog.'
---

# Changelog

`CHANGELOG.md` is the release notes of the package: the release workflow takes the notes of a tag from
its section. Entries go under `## Unreleased`.

## 1. Decide

Look at what is about to be committed (`git diff --cached`, or `git show <sha>` for a commit already
made) and ask: **would someone using the library notice this?**

Needs an entry:

- A new component, option, prop, export or `ssr()` getter.
- A behaviour change, a fix of a bug a user could hit, a changed or clearer error message.
- Anything a user has to change in their project: a rename, a removed API, a new required argument.
  Write "(breaking)" in the entry.
- Anything a connector has to change: the markers, the hydration data block, the first state a
  template has to write. `fluid-primitives` follows these by hand.

No entry:

- Tests, CI, tooling, formatting, refactors without a behaviour change, docs-only wording.
- A fix to something that is itself still under `Unreleased`: change that entry instead. Delete the
  entry of something that was added and removed again before a release.

When unsure, skip it and say so in one line. An empty entry is worse than a missing one.

## 2. Write

One bullet under the heading of what it is about: the component (`### DatePicker`), or `### Core` for
everything components share.

- One or two sentences. Name the thing: the function, the prop, the exact error.
- Say what the user sees or must do, not how the code works.
- Describe the result, not the commit: "`updateProps()` takes the same props as the constructor", not
  "Fix transformProps in updateProps".
- Extend a bullet when the change continues one under `Unreleased`.

The entry goes into the same commit as the change.

## Release

Not part of this skill: `pnpm run version <x.y.z>` turns `## Unreleased` into the section of the version.
