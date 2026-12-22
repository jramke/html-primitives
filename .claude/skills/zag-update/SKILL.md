---
name: zag-update
description: 'Update the Zag.js packages of html-primitives to a new release and work out what it means: changes that need a change in our code, new things worth using, and fixes. Use when Zag.js has a new release (a stable version or a new prerelease) to bump to, or when asked to check what changed in Zag.'
---

# Zag update

Every component wraps a Zag.js machine (`@zag-js/*`, pinned exactly in `package.json`, and in
`docs/package.json`). A new release can rename a part, change a default or fix a bug our classes, demos, docs
and tests depend on, and through them `fluid-primitives`. This skill bumps to the release, finds out what
changed, sorts it by what it means for us, and implements what needs doing.

Reports and commits are persisted text: write them in plain language, not in caveman style.

## 1. Bump

- **from** is the version pinned now. **to** is the release to move to (`npm view @zag-js/core dist-tags`; the
  prerelease line is `next`). Both have a tag `@zag-js/core@<version>` in `chakra-ui/zag`.
- `pnpm run bump-zag <to>` moves the package. Move the `@zag-js/*` packages in `docs/package.json` by hand, then
  `pnpm install`. All of them must resolve to one copy (`pnpm why @zag-js/core`): two copies mean two layer
  stacks, and nested popups close their parent.
- Run `pnpm types`, `pnpm test`, `pnpm build` and `pnpm --filter ./docs build`. Every failure belongs to the
  report under "Needs a change".
- Then the `contract` skill, for the components whose machine or connect function changed: `pnpm build` writes a new
  `dist/contract.json`, and its rules are only as good as the states they were held against.

## 2. Collect what changed

```bash
git -C ~/personal/dev/zag fetch upstream --tags    # origin of that clone is the user's fork
python3 .claude/skills/zag-update/collect-changes.py --repo ~/personal/dev/zag \
    --from @zag-js/core@<from> --to @zag-js/core@<to> \
    --lib package.json --out <scratchpad>/collect
```

It writes `packages.txt` (machines added or removed), `used.txt` (CHANGELOG lines of the packages we depend on,
directly or through other Zag packages), `other.txt` (everything else) and `commits.txt` (the commits worth
reading). Read `used.txt` and `commits.txt` in full and skim `other.txt` for new things.

- **CHANGELOGs** carry the intent and, for a breaking change, the migration. A release of the prerelease line also
  carries the stable releases that were merged into it.
- **Commits** catch what a CHANGELOG words badly. A `!` is a breaking change. Read the diff of anything ambiguous:
  `git -C ~/personal/dev/zag show <sha> -- packages/machines/<name>` (`*.connect.ts`, `*.types.ts`,
  `*.machine.ts`).
- **`packages.txt`** names new machines. Compare them with `src/components/`.

## 3. Sort every change

Decide per change against our code, not against Zag's wording. Where our side lives:

- `src/components/<name>/<name>.ts`: `keys`, `texts`, `lists`, `control`, and the overrides of `getPartProps()`,
  `getPartArgs()` and `render()`,
- the machines of our own (`*.machine.ts`: Field, Form, FieldArray, CheckboxGroup, Input, Textarea, Button): npm does
  not warn when the Zag machine they work with changes,
- `src/core/first-paint-check.ts`: the attributes `debug()` compares and the ones only Zag can write,
- `docs/src/demos/`, whose classes select Zag's `data-*` attributes, `docs/src/content/` and `tests/`.

The categories, in the order of the report:

1. **Needs a change in our code** (the focus). A renamed or removed part, prop, API method, data attribute or CSS
   variable we use or document; a changed default; a new part that has to be there to stay accessible; anything
   that makes types or tests fail after the bump. Name the files.
2. **New things** (machines, parts, props, `data-*` attributes): what each does and where we could use it. A new
   machine is one for the `add-zag-component` skill.
3. **Fixes and behaviour changes in what we use** that need no action: one line each, by component. Say when a fix
   removes a workaround of ours.
4. **For fluid-primitives**: what changed in the first state. Its PHP contexts and Fluid templates write by hand
   what `ssr()` gets from Zag, so a renamed part, a new attribute in the first state, a changed default or a
   renamed translation key needs a change there, and nothing fails to tell you.
5. **Not relevant**: one line naming the packages that changed and that we do not use.

Be exact about what the library does today: a wrong "we already handle this" costs more than a longer report. When
the library is unaffected, say why (the search that came back empty, the file that already matches).

## 4. Report

Show the list in the chat, by category, numbered, so the user can say "do 3 and 5". One bullet per change: what
changed, where it comes from (CHANGELOG version, PR or commit), and for categories 1, 2 and 4 what it means for us.
Also write it to `.claude/zag-updates/<from>-to-<to>.md` (do not commit it). Do not start implementing before the user
has seen the list, unless they named changes to start with: then start with exactly those.

## 5. Implement

One branch per change or per coherent group, from the branch that carries the bump.

- The `changelog` skill before each commit. A breaking Zag change that reaches the user is a breaking entry.
- Prefer the structural fix over a flag: when Zag renames something, rename ours to match instead of aliasing it.
- A test that guards a change fails when the guarded code is removed: break the code once on purpose.
- Verify as in step 1, plus a look at the docs site for what only a browser shows. After a bump the dev server keeps
  the old Zag in `docs/node_modules/.vite`: delete that folder first, else the check proves nothing.
- A bug of Zag itself goes to the `zag-upstream` agent, not into a workaround here.
- Each branch ends with a short note: what changed, what was verified, what was not.
