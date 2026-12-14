# Croquis

Zag.js components for HTML a server renders, in any language, without a UI framework. You write
the markup, Zag runs the behaviour, and this package connects the two.

```
@zag-js/*            behaviour: state machines
@croquis/ui          collects the props, paints the first state, hydrates the parts
your HTML            Astro, any JSX, PHP, Rails, Fluid, a template engine, plain HTML
```

## Why Croquis

A croquis is a quick sketch of a live model: a few minutes, a few lines, and the pose and proportions
are on the paper before any detail. That is what this package does to a page. Your server draws the
lines, the markup with a marker on every part. While the page loads, a small paint script lays down
the first state of every component from its props, so the right tab shows and closed content stays
hidden from the first frame. Then Zag's machines arrive and finish the picture: focus, keyboard,
everything that moves.

## Two ways to render

The browser shows HTML as it arrives, long before a module script runs. So the HTML of a component
has to be in its initial state already - closed content hidden, the selected tab marked - or the
page flashes until the components mount. How it gets there depends on whether your server runs
JavaScript:

```
Astro, JSX, Node      render with state ─────────────► hydrate
PHP, Rails, Fluid     render markers + props ─► paint ─► hydrate
```

- **Render with state.** The server getters run Zag on the server: `Tabs.ssr(collector, props)`
  returns the exact attributes of every part in its initial state. The page is final before any
  script runs.
- **Render without state.** The server writes only the markers of the parts, their keys and the
  props. A script in the head, 2–4 kB for the components of the page, paints the initial state of each component from its props as
  the parser reaches it, before the browser shows it. No server language computes state.

Both send the props as one JSON block, and both hydrate the same way.

## How it compares

Components for HTML a server renders are not new. What is new is the combination:

- **Bootstrap's JavaScript, Flowbite, Preline, UIkit** work in any server language through data
  attributes too. Their behaviour is written per library and their accessibility varies, and the
  initial state is whatever your markup says: you keep `class="collapse show"` and the JavaScript
  in step yourself.
- **Web components** (Web Awesome, Lit) work everywhere as well, but bring their own markup and
  shadow DOM, and show once their definition loaded.
- **Ark UI and Chakra** run the same Zag machines as this package, for React, Vue, Solid and
  Svelte only.

Croquis takes the behaviour from Zag, leaves the markup and the styles to you, and makes
the initial state no one's job: Zag writes it on a JavaScript server, the paint step everywhere
else, both tested against the machine. One contract - markers, one block of props - lets a
connector for any template engine stay three small helpers.

## Install

```sh
npm install @croquis/ui
```

The `@zag-js` packages come with it, at one exact version. The package is ESM, with a file per
component: `@croquis/ui/tabs`, `@croquis/ui/select`, `@croquis/ui/ssr` for the
server getters, and `@croquis/ui/paint` for the paint step.

## Render with state: Astro and Node

A collector per request holds the props of every instance. Astro renders the head of a layout before
the components in its slot, so a middleware writes the block once the page rendered:

```ts
// src/middleware.ts
import { defineMiddleware } from 'astro:middleware';
import { createCollector } from '@croquis/ui/ssr';

export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.croquis = collector;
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
        croquis: import('@croquis/ui/ssr').Collector;
    }
}
```

Then render a component with its parts and mount it:

```astro
---
import { Accordion } from '@croquis/ui/accordion';

const accordion = Accordion.ssr(Astro.locals.croquis, { defaultValue: ['one'] });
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
    import { mountAll } from '@croquis/ui';
    import { Accordion } from '@croquis/ui/accordion';

    mountAll('accordion', ({ props }) => new Accordion(props).init());
</script>
```

Every getter takes the arguments of Zag's `get<Part>Props()`, typed from Zag. The props and the
api are Zag's, so [Zag's docs](https://zagjs.com) are the reference for each component.

- Astro runs the middleware for prerendered pages too. It reads the whole page before it answers,
  so a page rendered on demand no longer streams.
- `ssr()` throws for a prop the JSON block cannot carry, a function or a class instance. Pass those
  in the browser, in the callback of `mountAll()`.
- Write the block last: `collector.toScript()` after every getter ran. A collector warns about an
  item recorded after it.
- An instance rendered this way carries `ssr: true` in the block, so the paint step leaves it
  alone.

Any other Node renderer takes the same steps: a collector per request, the getters while the page
renders, `collector.toScript()` into the head at the end.

## Render without state: PHP, Rails, Fluid, HTML

The server writes three things, which any template engine can:

1. **The marker of every part**, `data-<component>-<part>="<id>"`, and the key of a part that
   exists once per item, its `data-value` (or `data-index`).
2. **The props of every instance**, in one block in the head:
   `<script type="application/json" data-croquis>{"components":{"accordion":{"faq":{"props":{"id":"faq","defaultValue":["one"]}}}}}</script>`.
3. **The paint script** after the block, then your components as a module:

```html
<head>
    <script type="application/json" data-croquis>{"components":{…}}</script>
    <!-- the paint script of the page, joined by the collector from dist/paint/fragments.json -->
    <script>
        /* collector.paintScript(fragments) */
    </script>
    <script type="module" src="/build/components.js"></script>
</head>
<body>
    <div data-accordion-root="faq">
        <div data-accordion-item="faq" data-value="one">
            <button data-accordion-item-trigger="faq">One</button>
            <div data-accordion-item-content="faq">…</div>
        </div>
        <div data-accordion-item="faq" data-value="two">
            <button data-accordion-item-trigger="faq">Two</button>
            <div data-accordion-item-content="faq">…</div>
        </div>
    </div>
</body>
```

No `hidden`, no `aria-expanded`, no `data-state`: the paint script writes them from the props as
the parser adds the markup, the components write the same once they mount. A guide to the three
helpers in your server language is on the docs site: Write a connector.

### What the paint step covers

| Component                              | Paints                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| Accordion, Collapsible                 | which content shows, a collapsed size, triggers, indicators |
| Tabs, RadioGroup                       | the selection, the indicator measured under it              |
| Select, Combobox                       | the selection, the value text, the input value, the items   |
| Slider, Progress, RatingGroup          | the value: range, offsets, width, highlighted items         |
| Switch, Checkbox, Toggle, ToggleGroup  | checked and pressed                                         |
| Avatar                                 | the fallback, the image once it loaded                      |
| ScrollArea                             | the layout: a scrolling viewport, scrollbars over it        |
| Pagination                             | the pages, built from its templates, the current one        |
| NumberInput, PasswordInput, Clipboard  | the formatted value, the steps, visibility, the indicator   |
| Dialog                                 | open or closed                                              |
| NavigationMenu, Popover, Tooltip, Menu | closed                                                      |

Hidden inputs, of a Checkbox or a Select, get Zag's styles that keep them out of sight, and the
state props of a form control (`disabled`, `invalid`, `readOnly`, `required`) are painted too. The
tests hold every attribute Zag writes against the paint function, minus an explicit list of
attributes that only wire parts together, so a new Zag attribute fails them until it is painted.
One limit: an open Popover, Tooltip, Menu, Select or Combobox stays to its component, its position
is only known once it mounts.

The indicator of Tabs and RadioGroup, the size of a Slider's thumb and the image of an Avatar depend
on layout and the network, which no server knows. A paint function's `browser` step writes them,
once per frame and again when a web font loaded, and it also runs for an instance rendered with the
server getters. So a page rendered with state inlines the runtime and the snippets of these four,
if it has them.

### What it costs

A page with 45 components of nine kinds rendered without state, measured with web-vitals in Chrome
on a slow phone (4x CPU, 150 ms round trip, 1.6 Mbit/s), median of seven loads (`pnpm bench`):

| Paint script            | FCP    | LCP    | CLS          |
| ----------------------- | ------ | ------ | ------------ |
| None                    | 220 ms | 220 ms | 0.663 (poor) |
| Inlined, 4.6 kB gzipped | 264 ms | 268 ms | 0            |
| As a file               | 464 ms | 464 ms | 0            |

Without it, the content of closed panels shows until the components mount, 800 ms in, and jumps
away. Inlined it costs about 40 ms, mostly bytes: inline it, a file costs a round trip.

### Only what the page uses

`dist/paint/fragments.json` holds the paint code of every component, cut into fragments that share
one scope. The collector joins the ones a page needs into one inline script: the runtime, the code
its components share, once, and their paint functions. A component rendered with state needs only
what the browser measures, and most need nothing.

```ts
import fragments from '@croquis/ui/paint/fragments.json';

const paint = collector.paintScript(fragments); // code: <script nonce="…">${paint}</script>
```

What a component adds to a page, gzipped:

|                                                 | Rendered without state | With state  |
| ----------------------------------------------- | ---------------------- | ----------- |
| the runtime: reads the data, follows the parser | 1.3 kB                 | 1.3 kB      |
| `toggle`, `dialog`, `tooltip`, …                | 0.1–0.2 kB             | –           |
| `checkbox`, `switch`, `accordion`, `tabs`, …    | 0.4–0.7 kB             | tabs 0.45   |
| `select`, `radioGroup`, `slider`                | 1.0–1.3 kB             | 0.5–0.75    |
| `pagination`, `marquee`: lists from templates   | 1.5 kB                 | marquee 1.4 |
| `datePicker`: the days of an inline calendar    | 2.8 kB                 | 2.5         |
| `dist/paint.iife.js`: everything, no collector  | 10.3 kB                |             |

A page with Tabs, Collapsible, ScrollArea, Clipboard, Dialog, Tooltip, Select and Pagination gets
5.1 kB, rendered with state 1.8 kB. `pnpm size` holds the runtime to 1.5 kB and what a component
adds to 3.5 kB. `examples/php/src/Collector.php` joins the fragments in PHP.

With a bundler, import only what you need instead, and build it as a classic script:

```ts
import { accordion, startPainting, tabs } from '@croquis/ui/paint';

startPainting({ accordion, tabs });
```

## Hydrate

1. **`mountAll('tabs', callback)`** reads every hydration data block in the page, merges them by
   component and id, and removes them from the DOM.
2. **The callback runs once per instance** with its `id` and `props`, and returns the instance:
   `({ props }) => new Tabs(props).init()`. Callbacks only exist in the browser, so you add them
   here: `new Tabs({ ...props, onValueChange })`.
3. **`init()`** builds the machine, renders once and starts it. Rendering finds every part by its
   marker anywhere in the document and spreads Zag's props onto it, event handlers included. The
   server or the paint step wrote the same attributes, so nothing visible changes.
4. **On every state change** every part renders again.

`mountAll()` keeps watching the document:

- **Markup that arrives** - a view transition, HTMX, Turbo, a `fetch()` - brings its own block,
  and its instances mount. Parts of an instance that already mounted render when they arrive.
- **Markup that leaves** is destroyed a task later, once every element of an instance is gone. Put
  back in that time, it keeps its instance and its state.
- **Right away:** `mountWithin(element)` and `destroyWithin(element)`.

`getInstance('tabs', id)` finds a mounted instance, `mount('dialog', id, callback)` mounts one by
its id, also one rendered with `{ autoMount: false }`. `debug()` puts the hydration data and the
instances on `window.croquis`, for the console, and warns when an instance mounting
changes how one of its parts looks: the page showed it in another state until then. It turns
itself on in a dev server that sets `process.env.NODE_ENV` to `development` (Vite, webpack);
`debug(false)` keeps it off. Component names are camelCase:
`mountAll('toggleGroup', …)`, the attributes kebab-case: `data-toggle-group-item`.

## Parts, keys and items

The browser finds every element of a part by its marker and calls the part's Zag getter for it.
Three things tell it the arguments:

- **Keys** tell two elements of one part apart: `value` and `index`, and per part what a component
  declares, such as the `orientation` of a ScrollArea's scrollbars. A key is read from its
  `data-<key>` attribute, which Zag writes itself for most.
- **Inheritance:** a part without a key of its own takes it from the closest part of the same
  instance around it, the way an item passes its value to its trigger.
- **Items:** the other arguments of an item, such as `disabled`, come from the block, by value.

## Texts

Zag renders no text into a part. A component declares the text of a part that shows one, and every
render writes it, the paint step too:

| Component   | Part        | Text                        |
| ----------- | ----------- | --------------------------- |
| Select      | `valueText` | the labels of the selection |
| Slider      | `valueText` | `api.value.join(', ')`      |
| Progress    | `valueText` | `api.valueAsString`         |
| NumberInput | `valueText` | `api.formattedValue`        |

While the text is empty, the part shows its `data-placeholder`. The server getters return the same
text: `select.text('valueText', 'Choose')`.

## Collections: Select and Combobox

Their items come from a `collection`, which the block carries as its wire shape: the items and the
names of the properties to read. The PHP `ListCollection` of fluid-primitives renders the same shape.

```ts
Select.ssr(collector, {
    name: 'food',
    collection: { items: food, groupByKey: 'group' }, // also itemToValueKey, itemToStringKey, …
});
```

In the browser, `collection` can also be a `ListCollection`, and `toListCollection()` turns the wire
shape into one. The page renders every item, and what a framework would leave out is hidden: an
item the collection no longer holds, a group without items. The content, list and empty part get
`data-empty` without items. So filtering is a new collection:
`combobox.updateProps({ collection: { items: matches } })`.

- **Select:** render the `<option>`s of the hidden `<select>` yourself, Zag selects them.
- **Combobox:** the input shows the label, the root gets one hidden input per value with the
  `name` of the combobox.

## Menu

- **Checkbox and radio items** render with `menu.optionItem({ type, value, checked, name })`. The
  menu keeps their state, with `isChecked(value)` and an `onCheckedChange` prop.
- **A submenu** is a second Menu with `parentId`. Its trigger item, `share.triggerItem()`, sits in
  the parent's content.
- **An input part** filters the items by their text while you type.

## Lists the browser builds

Toasts, chosen files and the pages around the current one only exist in the browser. Each is a
list built from a `<template>` of its part, which `template(part, when?)` of the server getters
marks: `pagination.template('item')`. `when` picks a template for some entries only:
`toaster.template('toast', { type: 'error' })`. Elements already there are kept by their part and
key. See Derived markup in the docs.

- **Pagination:** with templates of `item` and `ellipsis`, the list follows the pages Zag shows.
  `pageUrls` gives the links their `href`, on the server too.
- **Toaster:** `toaster.store.create({ title, type })` clones the template of `toast` whose
  condition fits, else the one without. Register its props with `collector.add('toaster', …)`.
- **FileUpload:** the files are clones of the template of `item` in their item group, of
  `data-type="accepted"` or `"rejected"`.
- **DatePicker:** the weeks and days are clones of the templates of `tableRow` and `tableCell`; the
  paint step builds them for an inline calendar.

`repeat(parent, entries, host)` builds a list of your own the same way.

## Items from client state: `Template`

Render one item into a `<template>`, its components with `{ stencil: true }`, and clone it in the
browser:

```ts
import { Template } from '@croquis/ui';

list.append(new Template(templateElement, { value: String(index) }));
```

Every clone gives its components ids of their own and a copy of their hydration data, and they
mount once the clone is in the page. A `[]` in their `name` prop becomes `[value]`.

## Your own components

```ts
import * as carousel from '@zag-js/carousel';
import { defineComponent } from '@croquis/ui';

export class Carousel extends defineComponent('carousel', carousel, {
    keys: { indicator: ['index'] }, // the arguments that tell the elements of a part apart
}) {}
```

- Override `getPartArgs(part, el)`, `getPartProps(part, args)` or `ssrPartProps(part, args)` to
  change what a part gets.
- For a machine of your own, extend `Component` and write `initMachine()`, `initApi()` and
  `render()`. `this.hydrator` finds its parts.
- A piece of the page without a machine needs no class: a `mountAll()` callback that returns
  nothing runs once per instance, `createHydrator()` finds its parts.
- Paint it before it mounts with a paint function of your own, a `Paint` from
  `@croquis/ui/paint`: pass it to `startPainting()` with the others, or add it in a script
  after the paint script, `croquisPaint.carousel = paint`. `debug()` tells you whether it
  writes what Zag renders.

## Inside the package

Each component has a folder, `src/components/<name>/`: `<name>.ts` holds the component,
`<name>.paint.ts` its paint function, if it has one, with the `checks` the tests hold against Zag,
and `<name>.browser.ts` what only the browser measures, if anything. The paint code imports no
Zag. `src/paint.ts` lists every paint function. `scripts/build-paint.js` builds them all at once
with code splitting and turns each chunk into a fragment of one shared scope:
`dist/paint/fragments.json`.

## Examples

- [`examples/astro`](examples/astro): render with state, Astro and its middleware.
- [`examples/php`](examples/php): render without state, a page PHP renders with Twig: a
  `component()` function whose methods are the parts, `{{ tabs.trigger({ value: 'a' }) }}`,
  painted and hydrated. Run `composer install` in it first.
- [`examples/html`](examples/html): render without state, hand-written HTML with the block written
  by hand, and rows cloned from a `<template>`.

The HTML and PHP examples call `debug()` themselves: their bundles have no dev server.

They share `examples/shared/styles.css`. Build one with `pnpm --filter ./examples/<name> build`.
The docs site in `docs/` has a page per component, each with its Astro and Twig source.
