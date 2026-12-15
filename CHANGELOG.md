# Changelog

## Unreleased

### Core

- The Field and the form around a NumberInput, Combobox or DatePicker learn of a change Zag makes
  without an event (a stepper, a picked item or date) from a `change` event on the input. The
  dropzone and the trigger of a FileUpload are described by the Field, and its invalid state reaches
  the control as `aria-invalid`.
- A Form passes its api to `onSubmit`, which got `undefined`. A FieldArray has `createRow()` and
  `destroyRow()` to override, and the Select's value text is announced by Safari after a change.
- Slider writes the text of its `draggingIndicator`.
- New components Input, Textarea (a word count, and a soft `maxLength`: `maxLengthBehavior`
  `block`, `warn` or `invalid`) and Button (a loading state, `focusableWhenDisabled`), ported from
  Fluid Primitives. A component's `fieldConstraint()` gives the Field around it a rule of its own,
  through `FieldContext.constrain`.
- `spreadTextControlProps()` keeps the value a control holds on its first render while the machine
  has none yet: the value the server rendered or the browser restored stays.
- New components for forms: Field, Form, FieldArray, Fieldset and CheckboxGroup, ported from
  Fluid Primitives. A Form's `onSubmit` returns `true`, `false`, the errors by field name, or a
  server's messages by field path (`{ "user.email": ["Taken."] }`, under `objectName`).
- A component with a `control` part (`defineComponent(name, zag, { control: 'hiddenInput' })`)
  takes `disabled`, `readOnly`, `required`, `invalid` and `name` from the closest Field, where it
  sets none itself, and is described by the Field's texts. The checkboxes of a CheckboxGroup take
  their checked state from it. Underneath, `provide()` and `inject()` hand a value to the
  components inside an element, in any order of mounting; implement `FieldContext` for a group of
  your own. The paint step does the same with a paint function's `provides` and `control`.
  A provider implements `fieldContext()`; on the server, `ssr(collector, props, { inside })`
  renders a component with the state of the Field or group it is in.
- A Template clone is no longer held to the first-paint check of `debug()`: it mounts before a
  frame shows it. `debug()` no longer reports `aria-describedby` and `aria-labelledby`, which Zag
  sets once it found the parts they point to.
- `buildPaintFragments()` from `@croquis/ui/build` builds the paint functions of your own components
  into fragments, and `composePaint()` and `collector.paintScript()` take several sets:
  `paintScript([fragments, yours])`. The guide Custom components shows a component with a machine of
  its own, rendered, painted and mounted. `rolldown` is an optional peer dependency for it.
- A mounted instance renders again when the page adds a part of it, but not for a part its own
  `render()` added: a component that writes an element of its own on every render (a hidden input
  per value) no longer renders in a loop.
- For a connector on top of the package: `getHydrationData(name, id?)` gives the live hydration
  data (an entry added to it mounts like one from the server), a component has `entryName` and
  `getPeerInstance(id)` (Menu finds its parent with it, also under `ui:menu`), and
  `initHydrator(id, doc)` creates its hydrator, to override with one of your own.
- An instance built in a mount callback reads the hydration data of the entry it was mounted
  from, so `mountAll('ui:tabs', …)` finds the `items` of `ui:tabs`. `composePaint()` paints a
  namespaced name as the component of its path: `ui:tabs` as Tabs.
- A component name can have a namespace and levels: `app:card`, `molecules.checkboxGroup`. Entries
  are keyed by the whole name, so two collections with a `card` stay apart; the markers use the
  path only, a dot as a dash: `data-molecules-checkbox-group-root`.
- New components: Listbox, GridList (`gridlist`, Zag's name), TagsInput (its tags a list from
  templates), ColorPicker (colors as strings), QrCode and SignaturePad, with docs pages.
- A part inside a list entry gets the entry's arguments also when a part on the way carries the
  same `data-value` (TagsInput's item preview): its delete trigger knows its index.
- A template condition can compare: `template('row', { index: '!=0' })`, `'>=3'`, `'<2026-06-01'`.
  Numbers compare as numbers, other values as text.
- The paint code ships as `dist/paint/fragments.json`: built once with code splitting, cut into
  fragments of one shared scope. `collector.paintScript(fragments)` joins the ones a page needs
  into one script, each shared chunk once; a component rendered with state gets only what the
  browser measures (`<name>.browser.ts`). `composePaint()` and `paintPlan()` do the same for any
  collector. `dist/paint/runtime.js`, the per-component snippets and
  `window.croquisPaint.add()` are gone (breaking): add a paint function of your own with
  `croquisPaint.carousel = paint`. A paint function's `attributes`, `styles` and `texts`
  moved to a `checks` export, which never ships.
- `getPartProps(part, args, el)` gets the element in the browser, for a part whose getter depends
  on it.
- `debug()` warns about a `<template>` no entry can use: one without the element of its part, or
  one with the same part and conditions as an earlier one.
- The paint step writes what a form reads from an input, `type`, `name`, `form` and `value`, as
  Zag does: a form sent before the page mounts sends what it would after. The parity test
  compares them on every input.
- Lists replace the `xxxTemplate` parts: `repeat(parent, entries, host)` makes a parent hold one
  element per entry, keeps the elements there by part and key, and clones the missing ones from
  the `<template>` of their part, marked with `template(part, when?)`. `when` picks a template by
  the arguments of an entry, `template('toast', { type: 'error' })`. Components declare the lists
  they derive with `lists` in `defineComponent()`, and `texts` get the arguments of the part.
  Pagination, Select, Combobox, Marquee, DatePicker, FileUpload and Toaster use them; the
  `itemTemplate`, `ellipsisTemplate`, `itemGroupTemplate`, `rejectedItemTemplate` and
  `toastTemplate` parts are gone (breaking).
- `ComponentHydrator` is `Hydrator` now.
- Derived markup without a server mirror: a Select or Combobox puts flat items into groups cloned
  from an `itemGroupTemplate`, in the paint step and on every render, as the collection groups them.
- New components: Drawer, Editable, HoverCard, Meter, PinInput, each with a paint function; and
  AngleSlider, Carousel, FloatingPanel, ImageCropper, Splitter, Steps, Timer, Toolbar as
  definitions, their demos and paint functions to come.
- A getter's `children`, such as Editable's preview text, is written as text, never as HTML.
- New component: DatePicker. Dates are ISO strings in the props; the grid is cloned from one row and
  one cell of the markup, keeping their classes; `inline: true` shows the calendar in the page.
- New component: Marquee, with a paint function that makes the copies `autoFill` needs before the
  component mounts.
- The paint tests compare every attribute Zag writes, minus a list of attributes that only wire
  parts together. Paint functions now write the state props of form controls (`disabled`,
  `invalid`, `readOnly`, `required`), Slider's `dir`, `origin` and thumb size, `data-pressed`,
  `data-max` and `data-activation-direction`. New paint functions: Clipboard, NavigationMenu,
  NumberInput, PasswordInput; an open Dialog is painted open.
- `paintPage()` files the parts in one pass: 1000 components in about 16 ms instead of seconds.
  `startPainting()` reads the blocks again when markup names an instance it has not read, as when a
  block arrived in pieces, and runs `browser()` once per frame, again when web fonts loaded, never
  for a mounted instance.
- `debug()` reports any attribute the mount adds or changes on an instance rendered with state:
  an attribute of the template that Zag overwrites, or props that differ in the browser.
- Two ways to render: with state, where the server getters run Zag in Node, and without state,
  where any server writes markers, keys and props, and `@croquis/ui/paint` writes the
  initial state of each component in the browser before the page shows. `dist/paint.iife.js`
  (5.5 kB) is the prebuilt script for the head with every component. The targeted one:
  `dist/paint/runtime.js` plus a `dist/paint/<component>.js` per component, for a server that
  inlines only the components of the page. It paints Accordion, Collapsible, Tabs, Select,
  Combobox, Slider, Switch, Checkbox, Toggle, ToggleGroup, RadioGroup, and closed Dialog, Popover,
  Tooltip and Menu; the tests hold what it writes against Zag.
- An instance rendered with `ssr()` carries `ssr: true` in the hydration data, which the paint
  script leaves alone.
- Paint functions write the styles Zag sets too: hidden inputs out of sight, the layout of a scroll
  area, a collapsed size. New paint functions for Avatar, FileUpload, Progress, RatingGroup and
  ScrollArea; Collapsible keeps a `collapsedHeight` content visible.
- A paint function's `browser(context)` writes what only the browser knows and also runs for an
  instance rendered with state: Tabs and RadioGroup place their indicator under the selected item,
  Avatar shows its image once it loaded, so neither pops in when the component mounts.
- Pagination's paint function builds the list of pages from its templates while the page parses,
  and the component keeps those elements. `PaintContext.all(part)` gives the parts of an instance
  in the document so far, not only the ones that just arrived.
- Parts that arrive after their instance mounted render when they arrive.
- `debug()` warns when an instance mounting changes how one of its parts looks, naming the part and
  the attribute: the page showed it in another state until then.
- `debug()` compares in the next frame, after Zag's deferred first updates such as a measured
  indicator or a loaded image, and leaves out what Zag measures: `data-at-*`, `data-overflow-*`,
  a scroll area's corner.
- `debug()` turns itself on when `process.env.NODE_ENV` is `development`, as in the dev servers of
  Vite and webpack; `debug(false)` keeps it off.
- Each component lives in `src/components/<name>/`, its paint function next to it in
  `<name>.paint.ts`. The entries of the package stay as they were.

## 0.0.1

_2026-12-12_

The first release: Zag.js components for HTML that a server renders, without a UI framework.

### Toolbar

- A link and an input of a Toolbar get Zag's `link` and `input` getters: they share the `item`
  part with the buttons, and the element picks the getter.

### DatePicker

- The paint step builds the days of an inline DatePicker before the page shows, with every
  attribute Zag writes on them, held against Zag in five locales. New docs page: Calendar.

### Core

- `defineComponent(name, zag, { keys, texts })` turns a Zag package into a component class.
  `Component` is the base for a machine of your own.
- `Tabs.ssr(collector, props, { autoMount, stencil })` returns the attributes of every part and
  `text(part)` and `part(name)`, and registers the props with a collector. Props must be JSON.
- `createCollector()` collects the hydration data of a page or fragment, `toScript()` writes it.
- `mountAll(name, callback)`, `mount()`, `getInstance()`, `mountWithin()`, `destroyWithin()`:
  mounting follows the page as markup arrives and leaves.
- Part arguments come from declared keys (`data-<key>`, inherited from the closest part of the
  same instance) and the items of the hydration data.
- `ComponentHydrator` finds the parts of an instance, `Template` clones a `<template>`,
  `toListCollection()` reads the wire shape of a collection, `debug()` exposes the hydration
  data on `window.croquis`.

### Components

- Accordion, Avatar, Checkbox, Clipboard, Collapsible, Combobox, Dialog, FileUpload, Menu,
  NavigationMenu, NumberInput, Pagination, PasswordInput, Popover, Progress, RadioGroup,
  RatingGroup, ScrollArea, Select, Slider, Switch, Tabs, Toast, Toaster, Toc, Toggle,
  ToggleGroup, Tooltip.
