# Changelog

## 0.0.8

_2027-01-02_

### DatePicker

- **Breaking:** A form gets each date as `2026-12-24`, from a hidden input per date that the component adds to its root. Before, it got
  the text of the visible input, such as `24.12.2026` or `12/24/2026` depending on the locale. The visible input has no
  `name` any more, so remove it from a template in another language. Without a date the form gets nothing. An `inline`
  calendar no longer needs an input to submit. For another format, override `formValues()`.
- The `monthSelect` and `yearSelect` get their options: render an empty `<select>` for each.
- `showWeekNumbers` shows the week numbers. They have a template of their own, `template('tableCell', { type: 'week-number' })`
  and the same for `tableHeader`, or take the one of a day.
- In `range` mode `ssr()` names the table of a month after that month, as the browser does, and not
  "December 2026 - December 2026".
- The `change` event of a date picked in the calendar fires when the new date is in the form, and without an input too.

## 0.0.7

_2027-01-01_

### Core

- **Breaking:** `part()` throws when the element is missing, and the error names the part and the attribute. The new
  `optionalPart()` returns `null`, as `part()` did before: replace `part('close')?.` with `optionalPart('close')?.`, and
  `part('close')!` with `part('close')`. `parts()` is the same as before.
- `mountAll()`, `mount()`, `getInstance()` and `getHydrationData()` take the class of a component instead of its name:
  `mountAll(Tabs)`. Without a callback the instance starts with the props of your server. In a callback the `props` have the
  types of the class, without the functions, and TypeScript reports a missing `return`. Names work as before.
- The new interface `HydrationProps` types the props of code without a class, in the callback of `mountAll()` and in
  `collector.add()`. See [Custom components](https://ui.joostramke.com/custom-components#type-the-props).
- `translations` can come from any server: a text the machine wants as a function takes `%placeholders%`, as in
  `{ "itemLabel": "Page %page%" }`, or one text per case, as in `{ "triggerLabel": { "idle": "Copy", "copied": "Copied" } }`.
  Before, a Pagination with such a text did not start. It works for 16 components, see
  [Translations](https://ui.joostramke.com/translations), and with `translation()` for your own.
- **Breaking:** If you override `transformProps()` in a component with `translations`, call `super.transformProps()` in it, or the
  texts stay texts.
- A component with a machine of your own needs a lot less code. `defineComponent()` types `connect` by the machine, so it can
  stand in the same call, and `createMachine()`, `createAnatomy()` and the type `Service` come from `html-primitives`: you
  no longer install `@zag-js` packages for it. See [Custom components](https://ui.joostramke.com/custom-components).
- **Breaking:** A component of your own no longer lists its `props` and `propTypes`: remove them from `defineComponent()`. For the
  contract, the Vite plugin reads the props and their types from the TypeScript of your machine. That needs Vite 8. With Vite 7
  and in JavaScript it finds out which props the component reads and tries values for them, and the contract of the
  component has no `props` field.
- An error in the callback of `mountAll()` no longer keeps the other instances, and the `mountAll()` calls after it, from
  starting. It is reported like any uncaught error, so `window.onerror` gets it too.
- A production build no longer contains the checks of `debug()`, unless you call it yourself. That is about 0.7 kB less
  (gzip), a quarter of what a page with only components without a machine loads.
- A page can have globals: `createCollector({ globals: { locale: 'de-DE', dir: 'ltr', … } })` takes any JSON, and
  `getGlobals()` returns it in the browser. `locale` and `dir` are the default of every component. Without a `locale`, a
  NumberInput, DatePicker or ColorPicker still uses `en-US`. A connector writes them as `globals` next to `components`.
  What the browser must not see goes into `serverGlobals`, and `collector.globals` has both on the server.
- The warnings of `ssr()`, the collector, `mount()` and `mountWithin()` only show when `NODE_ENV` is `development`, like the
  others. Before, they also showed in production. You never need to call `debug()` yourself: it is for a connector whose
  server decides, see [Any server language](https://ui.joostramke.com/connectors#let-the-server-decide-about-debugging).
- `part()`, `optionalPart()`, `parts()`, `selector()` and `id` of a component work before `init()`.
- **Breaking:** `transformProps()` can't set or change the `id`, `init()` throws then. Pass the `id` to the constructor.

## 0.0.6

_2026-12-30_

### Core

- `parts` changes what a part gets: a function per part, around its getter. It can change the arguments, the props and the
  text, and it fills elements of your own, also in the items a component clones.
- **Breaking:** `withPartProps()` is gone, `parts` replaces it: `trigger: (props, { args }) => …` becomes
  `trigger: ({ next, args }) => …`, where `next()` returns the props. The type `PartOverrides` is now `PartFunctions`.
- The callback of `mountAll()` and `mount()` gets a `signal`. It aborts when the instance is destroyed, for listeners on
  `window`, timers and observers.
- A callback that returns no instance follows its markup too: the `signal` aborts when all its parts have left the page,
  and the callback runs again when they come back. Before, it ran once. Return the component if you create one, or it
  starts a second time.
- `selector(name)` returns the CSS selector of a part, on an instance and in the callback of `mountAll()` and `mount()`.
  It is for what `part()` can't find, such as the row around an element: `el.closest(list.selector('item'))`.
- A `<template>` can have a `<script>` next to its root element, which is what Astro writes for a component with a script.
  It runs once, with the first clone. Before, `Template` threw.

### Select, Combobox, Listbox and GridList

- The `itemText` of an item cloned from a template shows the label of the item. It was empty before.

## 0.0.5

_2026-12-27_

- Strict part names, and your own components in `contract.json`. This has breaking changes, see
  [#2](https://github.com/jramke/html-primitives/pull/2).

## 0.0.4

_2026-12-23_

### Core

- An instance that `mount()` started is destroyed when its markup leaves the page, also when the page never calls
  `mountAll()`. `mount()` starts a new instance for the next page with the same id. Before, it returned the old one with
  its old callbacks.

## 0.0.3

_2026-12-23_

- The logo in the README shows on npm in dark mode. The code is the same as in 0.0.2.

## 0.0.2

_2026-12-23_

### Core

- `contractOf()` and `createContract()` of `html-primitives/contract` hold each rule against more mixes of props: the
  ones the machine of the component reads, also a prop that does nothing alone, such as `min` without a value. The rules
  in `contract.json` are the same as in 0.0.1.

## 0.0.1

_2026-12-22_

The first release under the name html-primitives. The package was called `vanilla-primitives` before.

- More than 50 accessible, unstyled components for HTML that a server renders, on the state machines of Zag.js
  2.0.0-next.4. You write the elements and the styles, and mark each part with a `data-<component>-<part>` attribute.
- `mountAll()` starts every component of a kind on the page, and also the ones that arrive later. The props come from a
  JSON block in the page.
- `html-primitives/contract.json` describes the first state of every component as data, so a server in any language can
  render it. `html-primitives/contract-cases.json` has cases to test that against, and `html-primitives/vite` copies the
  contract to where your server reads it.
- `ssr()` returns the attributes of every part in Astro, JSX and other templates that run on Node.
- Forms with validation, and `defineComponent()` for components of your own.
