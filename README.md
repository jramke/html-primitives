# HTML Primitives

Accessible components for HTML you render yourself: dialogs, menus, selects, tabs and 50 more.
Unstyled, without a UI framework, powered by [Zag.js](https://zagjs.com).

```
@zag-js/*            behaviour: state machines
html-primitives      finds the parts in your HTML and runs the machines on them
your HTML            Astro, any JSX, PHP, Rails, Fluid, a template engine, plain HTML
```

You write the elements and mark which one is which part. The machine adds focus, keyboard, ARIA and
everything that moves.

## Install

```sh
npm install html-primitives
```

The `@zag-js` packages come with it, at one exact version. The package is ESM, with a file per
component: `html-primitives/tabs`, `html-primitives/select`, and `html-primitives/ssr` for the server.

## In Node: Astro, any JSX

A collector per request holds the props of every instance. Astro renders the head before the
components, so a middleware writes the block once the page rendered:

```ts
// src/middleware.ts
import { defineMiddleware } from 'astro:middleware';
import { createCollector } from 'html-primitives/ssr';

export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.collector = collector; // App.Locals: import('html-primitives/ssr').Collector
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    // the body renders while it is read: only now is the collector complete
    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(
        html.replace('</head>', () => `${collector.toScript()}</head>`),
        { status: response.status, headers }
    );
});
```

Then render a component with its parts and mount it:

```astro
---
import { Accordion } from 'html-primitives/accordion';

const accordion = Accordion.ssr(Astro.locals.collector, { defaultValue: ['one'] });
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
    import { mountAll } from 'html-primitives';
    import { Accordion } from 'html-primitives/accordion';

    mountAll('accordion', ({ props }) => new Accordion(props).init());
</script>
```

`ssr()` runs Zag on the server, so the HTML is in its first state before any script runs. Every getter
takes the arguments of Zag's `get<Part>Props()`, and the props and the api are Zag's: its docs are the
reference for each component.

- `ssr()` throws for a prop the block cannot carry, a function or a class instance. Pass those in the
  browser, in the callback of `mountAll()`.
- Write the block last, after every getter ran. A collector warns about an item recorded after it.
- The middleware reads the whole page before it answers, so a page rendered on demand no longer
  streams.

## In any other language

The template writes the markers of the parts, the props in one block, and the first state: `hidden` on
what is closed, and the attributes your styles read on what is on.

```html
<head>
    <script type="application/json" data-html-primitives>
        { "components": { "tabs": { "me": { "props": { "id": "me", "defaultValue": "work" } } } } }
    </script>
    <script type="module" src="/build/components.js"></script>
</head>
<body>
    <div data-tabs-root="me">
        <div data-tabs-list="me">
            <button data-tabs-trigger="me" data-value="work" aria-selected="true">Work</button>
            <button data-tabs-trigger="me" data-value="life">Life</button>
        </div>
        <div data-tabs-content="me" data-value="work">Things I made.</div>
        <div data-tabs-content="me" data-value="life" hidden>Who I am.</div>
    </div>
</body>
```

Zag adds the rest when it mounts. In development, `debug()` warns about a state you left out, with the
part and the attribute.

You do not have to write the state by hand. `html-primitives/contract.json` lists the parts, keys and
first-state attributes of every component, with the conditions that turn most of them on as data: one small
function in your language reads it for all components. `html-primitives/contract-cases.json` holds what Zag
renders, to test that function against. [`examples/php`](examples/php) has three small classes that write the
markers, the state and the block, for Twig; [fluid-primitives](https://fluid-primitives.com) does the same for TYPO3 Fluid.

## In the browser

- **`mountAll('tabs', callback)`** reads the blocks of the page and runs the callback once per
  instance: `({ props }) => new Tabs(props).init()`. Callbacks such as `onValueChange` go in here.
- **It follows the page.** Markup that arrives with a view transition, HTMX, Turbo or a `fetch()`
  brings its own block and mounts. Markup that leaves is destroyed.
- **`getInstance('tabs', id)`** finds a mounted instance. `.api` is Zag's api, `updateProps()` changes
  its props.
- **`mount('dialog', id, callback)`** mounts one instance, also one rendered with
  `{ autoMount: false }`.
- **`debug()`** puts the data and the instances on `window.htmlPrimitives` and checks the first state.
  It turns itself on in a dev server that sets `process.env.NODE_ENV` to `development`.

Component names are camelCase, `mountAll('toggleGroup', …)`, the markers kebab-case,
`data-toggle-group-item`.

## Select, Combobox, Listbox, GridList

Their items come from a `collection`: the items and the names of the properties to read.

```ts
Select.ssr(collector, {
    name: 'food',
    collection: { items: food, groupByKey: 'group' }, // also itemToValueKey, itemToStringKey, …
});
```

Render every item. What the current collection does not hold is hidden, so filtering is a new
collection: `combobox.updateProps({ collection: { items: matches } })`.

## Forms

`Field`, `Form`, `FieldArray`, `Fieldset`, `CheckboxGroup`, `Input`, `Textarea` and `Button` are this
package's own machines. A component inside a `Field` takes its `name`, `disabled`, `required` and
`invalid` from it and is described by its texts.

## Your own components

```ts
import * as carousel from '@zag-js/carousel';
import { defineComponent } from 'html-primitives';

export class Carousel extends defineComponent('carousel', carousel, {
    keys: { indicator: ['index'] }, // the arguments that tell the elements of a part apart
}) {}
```

- A machine of your own works the same way, with its `machine` and `connect`.
- `Tabs.withParts({ trigger: (props, { args }) => … })` changes what a part gets, typed by Zag and on the
  server too. Or extend `Component` and write `initMachine()`, `initApi()` and `render()`.
- A piece of the page without a machine needs no class: a `mountAll()` callback that returns nothing
  runs once per instance, `part()` and `parts()` find its parts.
- Lists the browser builds - rows, toasts, files - are clones of a `<template>`: `repeat()` and
  `Template`.

The docs in [`docs/`](docs) have a page per component and the guides.
