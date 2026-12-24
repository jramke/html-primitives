---
name: add-zag-component
description: Add a component to html-primitives from a Zag.js machine - the class, its exports, tests, a demo and a docs page. Use when asked to implement zag-js/<component>, add a component to this library, or wrap a new Zag.js machine.
---

# Add a component from a Zag machine

Most components are four lines: `defineComponent()` finds the parts and spreads Zag's props. The work is
finding out what the markup cannot say by itself. Never copy behaviour out of the machine.

Everything needed is in `node_modules`. Read it there, not on the web.

## 1. Read the machine

Add `"@zag-js/<component>"` to `package.json` at the exact version of the other Zag packages, then
`pnpm install`. `dist/*.mjs` is readable ESM:

- `<component>.connect.mjs`: what each part gets. This is the truth about attributes.
- `<component>.types.d.ts`: the props, the api, the arguments of each getter.
- `<component>.anatomy.mjs`: the parts.

`docs/node_modules/@zag-js/docs/data/` has the same as JSON (`api.json`, `data-attr.json`, `css-vars.json`,
`accessibility.json`). The docs page renders its tables from it.

## 2. Write the class

`src/components/<component>/<component>.ts`:

```ts
import * as zag from '@zag-js/<component>';
import { defineComponent } from '../../core/zag-component';

export class Example extends defineComponent('example', zag) {}
```

Then go through the getters in `connect.mjs` and add only what applies:

| The machine has                                         | Use                                                              |
| ------------------------------------------------------- | ---------------------------------------------------------------- |
| A getter with arguments other than `value` and `index`  | `keys: { scrollbar: ['orientation'] }`                           |
| A part of ours that is not in Zag's anatomy             | `{ ...zag, anatomy: zag.anatomy.extendWith('x') }` as the module |
| A part that shows a text of the api                     | `texts: { valueText: api => api.valueAsString }`                 |
| A list the api derives (pages, files, weeks)            | `lists`, with a `<template>` per part                            |
| An input that submits a value                           | `control`, the part a Field labels                               |
| A collection of items                                   | extend `CollectionComponent`, as Select does                     |
| A getter that needs an argument the markup cannot carry | override `getPartProps()`, as Pagination does                    |
| Props that are no JSON (dates, colors)                  | `transformProps()`, as DatePicker does                           |

A `render()` of your own is the last resort. One that spreads a part itself takes the props from
`this.getPartProps(part, args, el)` and not from the api, so a subclass can still change them.

No entry file and no export to add: `html-primitives/<component>` is
`src/components/<component>/<component>.ts`.

## 3. Test

Add the component to the table in `tests/parity.test.ts`: what `ssr()` writes has to be what the browser
renders. Test only what this package adds on top of Zag: a key, a text, a list, an override. Run the
`test-audit` skill on anything more.

Then the `contract` skill for the new component: the rules in `contract.json` are guessed from rendered states, and the
machine you just read knows the states that matter.

## 4. Docs

- `docs/src/demos/<component>.astro`: one demo, styled, with its `mountAll()`. Copy the shape of
  `switch.astro`.
- An entry in `docs/src/data/components.ts`. `detail` says what the demo shows that a hand-written script
  rarely gets right.

## 5. Check

```bash
pnpm lint && pnpm format && pnpm types && pnpm test && pnpm build && pnpm --filter ./docs build
```

Then open the page (`pnpm --filter ./docs dev`): no `debug()` warning in the console, and the keyboard works
as `accessibility.json` says.

Write the changelog entry with the `changelog` skill. `fluid-primitives` adds the PHP context and the Fluid
templates on its side, with its own `add-zag-primitive` skill.
