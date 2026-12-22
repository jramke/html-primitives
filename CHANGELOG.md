# Changelog

## Unreleased

### Core

- The package is called `html-primitives`, `@croquis/ui` before (breaking): the block is
  `data-html-primitives`, the events start with `html-primitives:`, `debug()` fills
  `window.htmlPrimitives`.
- The paint step is gone (breaking), with `@croquis/ui/paint`, `@croquis/ui/build`,
  `collector.paintScript()` and the `ssr` flag of the hydration data. A server writes the first state:
  `ssr()` in Node, the template anywhere else, `hidden` on what is closed. No paint function for a
  component of your own any more.
- A component finds its parts with `part(name)` and `parts(name)`, a `mountAll()` callback gets `part`,
  `parts` and `markers` (breaking): `this.hydrator.query()` is `this.part()`, `queryAll()` is `parts()`,
  `createHydrator()` is gone. The rest of the hydrator is `this.markers`, of the class `Markers`
  (`Hydrator` and `ComponentHydrator` before), and `stamp()` is `mark()`.
- `Tabs.withParts({ trigger: (props, { args, api }) => … })` changes the props of some parts, typed by
  Zag's api, in the browser and in `ssr()`. Call it again on the result for more.
- `html-primitives/contract.json` describes every component for a template in another language: the
  marker and the keys of each part, the arguments of its items, the attributes of its first state and
  the props of the block. `when` says when an attribute is on, as conditions a server in any language
  evaluates, for all but the ones that take a calculation. Every component page shows it. `contractOf()` of
  `html-primitives/contract` makes it for a component of your own.
- `html-primitives/contract-cases.json` holds what Zag renders for every component in its states, to test
  the code that writes the first state in another language.
- A getter argument left `undefined`, such as `disabled` of an item, no longer adds an empty item to the
  hydration data. A DatePicker table takes its `view` as a key: `picker.table({ view: 'month' })` writes
  `data-view`.
- `getPartProps(part, args, el)` of a subclass reaches every part: the cells of a DatePicker, the files of
  a FileUpload, the strokes of a SignaturePad and the trigger item of a submenu went around it. Every
  component takes the element as its third argument.
- `debug()` tells a template which state it left out. It takes a missing state and one that says off,
  such as `aria-selected="false"`, as the same. It also names a missing `checked`, `required`,
  `aria-disabled` or `aria-invalid`.
- The Field and the form around a NumberInput, Combobox or DatePicker learn of a change Zag makes
  without an event (a stepper, a picked item or date) from a `change` event on the input. The
  dropzone and the trigger of a FileUpload are described by the Field, and its invalid state reaches
  the control as `aria-invalid`.
- A Form passes its api to `onSubmit`, which got `undefined`. A FieldArray has `createRow()` and
  `destroyRow()` to override, and the Select's value text is announced by Safari after a change.
- Slider writes the text of its `draggingIndicator`.
- `updateProps()` takes the same props as the constructor: `transformProps()` runs again with all
  props, and the machine gets what changed. A DatePicker takes ISO strings and a ColorPicker color
  strings there too (both threw), a Pagination new `pageUrls` and a Menu a new `onCheckedChange` (both
  were ignored), and a Menu keeps resetting its filter with a new `onOpenChange`. `userProps` follows
  `updateProps()`.
- `repeat()`: two entries with the same key (a TagsInput with `allowDuplicates`) no longer add an
  element on every render, and rows keyed by `index` keep their element, focus included, in a list of
  a component with hydration data.
- `text(part, placeholder, args)` of the server getters takes the arguments of the part, so a Timer's
  numbers render on the server.
- Select, Combobox, Listbox and GridList share one base class.
- Removed (breaking): `uid()`, the comparisons in template conditions (`'!=0'`, `'>=3'`: a template
  without a condition is for every other entry), and eight `@zag-js` dependencies no component used.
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
  your own.
  A provider implements `fieldContext()`; on the server, `ssr(collector, props, { inside })`
  renders a component with the state of the Field or group it is in.
- A Template clone is not held to the check of `debug()`: it mounts before a frame shows it. `debug()`
  does not report `aria-describedby` and `aria-labelledby`, which Zag sets once it found the parts they
  point to.
- A mounted instance renders again when the page adds a part of it, but not for a part its own
  `render()` added: a component that writes an element of its own on every render (a hidden input
  per value) no longer renders in a loop.
- For a connector on top of the package: `getHydrationData(name, id?)` gives the live hydration
  data (an entry added to it mounts like one from the server), a component has `entryName` and
  `getPeerInstance(id)` (Menu finds its parent with it, also under `ui:menu`), and
  `initMarkers(id, doc)` creates its markers, to override with your own.
- An instance built in a mount callback reads the hydration data of the entry it was mounted
  from, so `mountAll('ui:tabs', …)` finds the `items` of `ui:tabs`.
- A component name can have a namespace and levels: `app:card`, `molecules.checkboxGroup`. Entries
  are keyed by the whole name, so two collections with a `card` stay apart; the markers use the
  path only, a dot as a dash: `data-molecules-checkbox-group-root`.
- New components: Listbox, GridList (`gridlist`, Zag's name), TagsInput (its tags a list from
  templates), ColorPicker (colors as strings), QrCode and SignaturePad, with docs pages.
- A part inside a list entry gets the entry's arguments also when a part on the way carries the
  same `data-value` (TagsInput's item preview): its delete trigger knows its index.
- `getPartProps(part, args, el)` gets the element in the browser, for a part whose getter depends
  on it.
- `debug()` warns about a `<template>` no entry can use: one without the element of its part, or
  one with the same part and conditions as an earlier one.
- Lists replace the `xxxTemplate` parts: `repeat(parent, entries, host)` makes a parent hold one
  element per entry, keeps the elements there by part and key, and clones the missing ones from
  the `<template>` of their part, marked with `template(part, when?)`. `when` picks a template by
  the arguments of an entry, `template('toast', { type: 'error' })`. Components declare the lists
  they derive with `lists` in `defineComponent()`, and `texts` get the arguments of the part.
  Pagination, Select, Combobox, Marquee, DatePicker, FileUpload and Toaster use them; the
  `itemTemplate`, `ellipsisTemplate`, `itemGroupTemplate`, `rejectedItemTemplate` and
  `toastTemplate` parts are gone (breaking).
- A Select or Combobox puts flat items into groups cloned from a `<template>` of its `itemGroup` part, as
  the collection groups them.
- New components: Drawer, Editable, HoverCard, Meter, PinInput, AngleSlider, Carousel, FloatingPanel,
  ImageCropper, Splitter, Steps, Timer, Toolbar.
- A getter's `children`, such as Editable's preview text, is written as text, never as HTML.
- New component: DatePicker. Dates are ISO strings in the props; the grid is cloned from one row and
  one cell of the markup, keeping their classes; `inline: true` shows the calendar in the page.
- New component: Marquee.
- `debug()` reports any attribute the mount adds or changes on an instance rendered with state:
  an attribute of the template that Zag overwrites, or props that differ in the browser.
- Parts that arrive after their instance mounted render when they arrive.
- `debug()` warns when an instance mounting changes how one of its parts looks, naming the part and
  the attribute: the page showed it in another state until then.
- `debug()` compares in the next frame, after Zag's deferred first updates such as a measured
  indicator or a loaded image, and leaves out what Zag measures: `data-at-*`, `data-overflow-*`,
  a scroll area's corner.
- `debug()` turns itself on when `process.env.NODE_ENV` is `development`, as in the dev servers of
  Vite and webpack; `debug(false)` keeps it off.
- Each component lives in `src/components/<name>/`. The entries of the package stay as they were.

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
