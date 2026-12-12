# vanilla-primitives

Zag.js components for server-rendered HTML, without a UI framework. You write the markup, Zag
runs the behaviour, and this package connects the two: on the server it writes the attributes of
every part, and in the browser it finds those parts again and hydrates them.

```
@zag-js/*            behaviour: state machines, connect, anatomy
vanilla-primitives   writes the attributes on the server, finds the parts and mounts in the browser
your HTML            Astro, any JSX renderer, a template engine, or plain HTML
```

## Install

```sh
npm install vanilla-primitives
```

The `@zag-js` packages come with it, at one exact version. The package is ESM, with a file per
component: `vanilla-primitives/tabs`, `vanilla-primitives/select`, and `vanilla-primitives/ssr`
for the server.

## Examples

- [`examples/astro`](examples/astro): Astro with the server getters and its own middleware.
- [`examples/html`](examples/html): hand-written HTML with the hydration data block written by
  hand, and rows cloned from a `<template>`.
- [`examples/php`](examples/php): a page rendered by PHP, with a collector of about 30 lines.

They share their styles, `examples/shared/styles.css`, and call `debug()`. Each builds its browser script with `pnpm --filter ./examples/<name> build`. Serve the HTML
example with any static server, the PHP one with `pnpm --filter ./examples/php serve`.

## Lifecycle

### On the server, once per request

1. **Create a collector.** `createCollector()` holds the hydration data of one page, or one
   fragment. Create a new one for every request: an instance id is unique within the page it
   is rendered into.
2. **Render the components.** `Tabs.ssr(collector, props)` builds the Zag machine without
   starting it and registers the props of the instance with the collector. It returns one
   getter per part.
3. **Spread the parts.** `tabs.trigger({ value: 'one' })` returns the attributes Zag gives that
   part in its initial state: `id`, `aria-*`, `data-state`, `hidden`, the part marker
   `data-tabs-trigger="<id>"`. Getter arguments other than the value, such as `disabled`, go into
   the collector.
4. **Write the hydration data last.** `collector.toScript()` returns one
   `<script type="application/json" data-vanilla-primitives>` with the props of every instance
   and the arguments of its items. Call it only once everything is rendered, because the getters
   add to it while they run. The head is the usual place for the block.

### In the browser

1. **`mountAll('tabs', callback)`** reads every hydration data block in the page, merges them by
   component and id, and removes them from the DOM.
2. **The callback runs once per instance** that is not mounted yet, with its `id` and `props`.
   It is skipped for an instance rendered with `{ autoMount: false }` or `{ stencil: true }`.
   Return the instance: `({ props }) => new Tabs(props).init()`.
3. **`init()`** builds the machine, renders once and starts the machine. Rendering finds every
   part by its marker in the whole document and spreads Zag's props onto it, event handlers
   included. Since the server wrote the same attributes, nothing visible changes on hydration.
4. **On every state change** the machine connects again and every part renders again.

### While the page changes

`mountAll()` keeps watching the document:

- **Markup that arrives**, swapped in by a view transition, HTMX, Turbo or a `fetch()`, brings
  its own hydration data block. The block is read and the instances whose parts arrived mount.
- **Markup that leaves** is destroyed a task later, once every element an instance rendered
  onto is gone. An element that is put back in that time, as some page swaps do, keeps its
  instance and its state. The hydration data stays, so the same markup mounts again when it
  comes back.
- **Right away:** `mountWithin(element)` mounts what is inside an element now,
  `destroyWithin(element)` destroys what is inside it now and forgets its hydration data.

Call `debug()` to look at the hydration data and the instances in the console: it puts both on
`window.vanillaPrimitives`, live, since the blocks are gone from the page once read. Leave it out
of production.

`getInstance('tabs', id)` finds a mounted instance. `mount('dialog', id, callback)` mounts one by
its id, also one rendered with `{ autoMount: false }`. Component names are camelCase, as in Fluid:
`mountAll('toggleGroup', …)`. The attributes stay kebab-case: `data-toggle-group-item`.

## The first paint without server logic

The components mount once the page is parsed, so until then the page shows the markup as the server
wrote it. A server that writes only markers and props would show every closed panel for that moment.
The paint script closes that gap, so no server computes the initial state of a component:

```html
<head>
    <script type="application/json" data-vanilla-primitives>{"components":{…}}</script>
    <!-- 1.6 kB, classic, before the body -->
    <script src="/node_modules/vanilla-primitives/dist/paint.iife.js"></script>
    <script type="module" src="/your-components.js"></script>
</head>
```

As the parser adds the markup of a component, the script writes its initial state from the props in
the hydration data - `hidden`, `data-state`, `aria-expanded` and the like - before the browser paints
it. The components mount later, as usual, and write the same attributes. It paints Accordion,
Collapsible, Tabs, Switch, Checkbox, Toggle, ToggleGroup, RadioGroup, and Dialog, Popover, Tooltip
and Menu while closed. The tests hold every attribute it writes against the ones Zag writes.

An instance rendered with the server getters (`ssr()`) carries `ssr: true` in the hydration data:
its attributes are Zag's already, so the paint script leaves it alone. For your own selection, import
the paint functions and start it yourself: `startPainting({ accordion, tabs })` from
`vanilla-primitives/paint`.

## Parts, keys and items

The browser finds every element of a part by its marker, `data-<component>-<part>="<id>"`, and
calls the part's Zag getter for it. Three things tell it the arguments of that call:

- **Keys** tell two elements of one part apart: `value` and `index` for every part, and per part
  what a component declares, such as the `orientation` of a ScrollArea's scrollbars or `copied`
  for the two indicators of a Clipboard. A key is read from its `data-<key>` attribute, which Zag
  writes itself for most: `data-value`, `data-index`, `data-orientation`.
- **Inheritance:** a part without a key of its own takes it from the closest part of the same
  instance around it, the way an item passes its value to its trigger. A part of another
  component in between passes nothing on.
- **Items:** the other arguments of an item, such as `disabled`, come from the hydration data, by
  its value. The browser never reads them from the DOM, where Zag writes its own `data-disabled`.

The server getters write all of it. In HTML you write yourself, the keys are what the parts need:

```html
<div data-accordion-root="faq">
    <div data-accordion-item="faq" data-value="one">
        <button data-accordion-item-trigger="faq">One</button>
        <div data-accordion-item-content="faq" hidden>…</div>
    </div>
</div>
```

## Astro

Astro renders the head of a layout before the components in its slot, so the hydration data block
is written after the page rendered, in a middleware. It is a few lines you own:

```ts
// src/middleware.ts
import { defineMiddleware } from 'astro:middleware';
import { createCollector } from 'vanilla-primitives/ssr';

export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.vanillaPrimitives = collector;
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    // the body renders while it is read: only now is the collector complete
    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html.replace('</head>', `${collector.toScript()}</head>`), {
        status: response.status,
        headers,
    });
});
```

```ts
// src/env.d.ts
declare namespace App {
    interface Locals {
        vanillaPrimitives: import('vanilla-primitives/ssr').Collector;
    }
}
```

Astro runs the middleware for prerendered pages too. It reads the whole page before it answers,
so a page rendered on demand no longer streams.

Then render a component with its parts:

```astro
---
import { Accordion } from 'vanilla-primitives/accordion';

const accordion = Accordion.ssr(Astro.locals.vanillaPrimitives, { defaultValue: ['one'] });
---

<div {...accordion.root()}>
    {items.map(({ value, title, body }) => (
        <div {...accordion.item({ value })}>
            <h3 {...accordion.itemHeader({ value })}>
                <button {...accordion.itemTrigger({ value })}>{title}</button>
            </h3>
            <div {...accordion.itemContent({ value })}>{body}</div>
        </div>
    ))}
</div>

<script>
    import { mountAll } from 'vanilla-primitives';
    import { Accordion } from 'vanilla-primitives/accordion';

    mountAll('accordion', ({ props }) => new Accordion(props).init());
</script>
```

Every getter takes the arguments of Zag's `get<Part>Props()`, typed from Zag. The props and the
api are Zag's, so [Zag's docs](https://zagjs.com) are the reference for each component. Style a
part with the attributes Zag renders: `[data-accordion-item-trigger][data-state='open']`.

Callbacks only exist in the browser, so you add them there:

```ts
mountAll('accordion', ({ props }) =>
    new Accordion({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
);
```

## Without Astro

The same steps with any renderer: a collector per request, then its block into the page once the
page is rendered.

```ts
import { createCollector } from 'vanilla-primitives/ssr';
import { Tabs } from 'vanilla-primitives/tabs';

const collector = createCollector();
const body = renderPage(collector); // every ssr() and getter call happens in here
const html = layout.replace('</head>', `${collector.toScript()}</head>`);
```

A fragment rendered for a `fetch()` gets a collector of its own and puts its block into the
fragment: `collector.toScript() + markup`. The ids a collector makes carry a random segment of
their own, so they never collide with those of the page.

## Texts

Zag renders no text into a part, a framework does it in its template. Here a component declares
the text of a part that shows one, as a function of its api, and every render writes it:

| Component   | Part        | Text                   |
| ----------- | ----------- | ---------------------- |
| Select      | `valueText` | `api.valueAsString`    |
| Slider      | `valueText` | `api.value.join(', ')` |
| Progress    | `valueText` | `api.valueAsString`    |
| NumberInput | `valueText` | `api.formattedValue`   |

While the text is empty, the part shows its `data-placeholder`. On the server, `text(part)` returns
the same text for the content of the part, with the placeholder as its second argument:

```astro
<span {...select.valueText()} data-placeholder="Choose">{select.text('valueText', 'Choose')}</span>
```

The text replaces the content of the part, so give it only text. A component of your own declares
texts like keys, typed by the api; a subclass changes one by declaring `static texts`:

```ts
export class Slider extends defineComponent('slider', zag, {
    texts: { valueText: api => api.value.join(' – ') },
}) {}
```

## Collections: Select and Combobox

Their items come from a `collection`. The hydration data is JSON and a `ListCollection` has
functions, so the server passes its wire shape: the items and the names of the properties to
read. The PHP `ListCollection` of fluid-primitives renders the same shape.

```ts
const select = Select.ssr(collector, {
    name: 'food',
    collection: { items: food, groupByKey: 'group' }, // also itemToValueKey, itemToStringKey, …
});
```

`ssr()` throws for a prop that would not arrive in the browser as it was passed, such as a
`ListCollection` or a function. In the browser, a `collection` can be either, and
`toListCollection()` turns the wire shape into one.

The page renders every item. An item element is found by its `data-value`, which its getter
writes. What a framework would leave out is hidden instead, computed from the current collection,
so the server writes the same:

- an item the collection no longer holds gets `hidden`, a group without items too,
- the content, the list and the empty part get `data-empty` when the collection has no item.

So filtering is a new collection: `combobox.updateProps({ collection: { items: matches } })`.
Show the empty part with CSS: `[data-combobox-empty]:not([data-empty]) { display: none }`.

For a form:

- **Select:** render the `<option>`s of the hidden `<select>` yourself, Zag selects them.
- **Combobox:** the input shows the label, so the root gets one hidden input per value with the
  `name` of the combobox. Free text counts as the value with `allowCustomValue`.

The value text shows the selection, see [Texts](#texts).

## Menu

- **Checkbox and radio items** render with `menu.optionItem({ type, value, checked, name })`. Zag
  only reports a click, so the menu keeps their state: `isChecked(value)`, and an
  `onCheckedChange` prop of its own. The radio items of one `name` keep one of them checked.
- **A submenu** is a second Menu with `parentId`. Its trigger item sits in the parent's content,
  marked with `share.triggerItem()`, and the parent renders it once both mounted.
- **An input part** filters the items while you type, by their `valueText` or text, ignoring case
  and accents, in the `locale` prop or the `lang` of the page. Items that do not match leave the
  page, since Zag's keyboard navigation reads them from there. Groups without items hide, and the
  content, list and empty parts get `data-empty`.

See [`examples/astro`](examples/astro/src/components/Actions.astro).

## Lists the browser builds

Some components show what only exists in the browser: toasts, chosen files, the pages around the
current one. Each clones a `<template>` it owns. On the server, `part(name, keys)` writes the
marker of such a part, which is no Zag getter: `pagination.part('itemTemplate')`.

- **Pagination:** with an `itemTemplate` and an `ellipsisTemplate` in its list, the list follows
  the pages Zag shows. An item keeps its element while its page is shown, so a clicked item keeps
  the focus. `pageUrls` (`{ 1: '/news', 2: '/news?page=2' }`) gives the links their `href`, on
  the server too.
- **Toaster:** `toaster.store.create({ title, type })`. A toast is a clone of the
  `toastTemplate` whose `data-type` is its type, else the one without. The title, description
  and action show the toast's text, or what the template put into them. Register its props with
  `collector.add('toaster', { props: { id, placement } })`: it has no `ssr()`.
- **FileUpload:** the files are clones of the `itemTemplate` in the item group of
  `data-type="accepted"`, and of the `rejectedItemTemplate` in the one of `"rejected"`. Of the item
  previews of a template, the first whose `data-match` fits the file stays. `fileValue(file)` is
  the `data-value` of its item.
- **Toc:** its `items` are plain data, so they travel. `scrollEl` is a function: pass it in the
  browser.

See [`examples/html`](examples/html) for the Toaster and the FileUpload, and
[`examples/astro`](examples/astro/src/components/Pages.astro) for the Pagination and the Toc.

## Items from client state: `Template`

For markup that does not exist when the server renders, such as the rows of a list built from
client state, render one item into a `<template>`, its components with `{ stencil: true }`:

```astro
---
const row = Tabs.ssr(Astro.locals.vanillaPrimitives, { id: 'row' }, { stencil: true });
---
<template id="row">
    <div {...row.root()}>…</div>
</template>
```

Then clone it in the browser:

```ts
import { Template } from 'vanilla-primitives';

const clone = new Template(document.querySelector<HTMLTemplateElement>('#row')!, {
    value: String(index),
});
list.append(clone);
```

Every clone gives the components inside it ids of their own (`row:1`, `row:2`, …) and a copy of
their hydration data, so `mountAll()` mounts them once the clone is in the page. The `value` is
set as `data-value` on the parts in the clone of a component outside it, such as the item of a
list, which renders them after its `refresh()`. A `[]` in the `name` prop of the components
inside becomes `[value]`, so `items[]` becomes `items[3]`.

## Your own components

`defineComponent()` turns any Zag package into a component:

```ts
import * as carousel from '@zag-js/carousel';
import { defineComponent } from 'vanilla-primitives';

export class Carousel extends defineComponent('carousel', carousel) {}
```

Declare the keys of parts that are told apart by more than `value` and `index`, typed by the
arguments of their getters:

```ts
export class ScrollArea extends defineComponent('scrollArea', scrollArea, {
    keys: { scrollbar: ['orientation'], thumb: ['orientation'] },
}) {}
```

Override a method to change what a part gets:

- `getPartArgs(part, el)`: the arguments the getter of `part` gets for an element, for a part
  whose arguments neither keys nor items describe.
- `getPartProps(part, args)`: the props of `part`, on the server and in the browser.
- `ssrPartProps(part, args)`: what only the server writes, when the browser renders a part with
  more than its own machine.
- `transformProps(props)`, `render()`, `destroy()`: as on `Component`.

For a machine of your own, extend `Component` and write `initMachine()`, `initApi()` and
`render()`. A component finds its parts with `this.hydrator`, a `ComponentHydrator`:
`this.hydrator.query('root')`, `queryAll('item')`, `selector('item')`.

A piece of the page that only needs its parts and no machine can skip the class: a `mountAll()`
callback that returns nothing runs once per instance, and `createHydrator()` finds its parts.
Give it a hydration entry like any component (`"rowList": { "rows": { "props": { "id": "rows" } } }`):

```ts
mountAll('rowList', ({ createHydrator }) => {
    const parts = createHydrator();
    parts.query('trigger')?.addEventListener('click', () => {
        parts.query('list')?.append(new Template(parts.query('template')!));
    });
});
```
