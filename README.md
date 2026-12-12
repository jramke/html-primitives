# vanilla-primitives

Zag.js components for server-rendered HTML, without a UI framework. You write the markup, Zag
runs the behaviour, and this package connects the two: on the server it writes the attributes of
every part, and in the browser it finds those parts again and hydrates them.

```
@zag-js/*            behaviour: state machines, connect, anatomy
vanilla-primitives   finds parts, mounts instances, writes the attributes on the server
your HTML            Astro, any JSX renderer, a template engine, or plain HTML
```

## Astro

Add the middleware once. It gives every page a collector and writes the hydration data into the
head after the page rendered:

```ts
// src/middleware.ts
export { onRequest } from 'vanilla-primitives/astro';
```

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

`mountAll()` calls its callback once per instance the server rendered, with the props of that
instance. Callbacks only exist in the browser, so you add them there:

```ts
mountAll('accordion', ({ props }) =>
    new Accordion({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
);
```

`getInstance('accordion', id)` finds a mounted instance, `mount('dialog', id, callback)` mounts one
by its id. Component names are camelCase, as in Fluid: `mountAll('toggleGroup', …)`. The
attributes stay kebab-case: `data-toggle-group-item`.

## How the HTML and the browser meet

1. **Part:** every part carries Zag's own attribute, `data-<component>-<part>="<id>"`. The browser
   looks it up in the whole document, so a part can sit anywhere, for example at the end of
   `<body>` for a dialog.
2. **Item:** a part that exists once per item carries its `data-value` (or `data-index`). Zag
   writes most of them itself.
3. **Hydration data:** one `<script type="application/json" data-vanilla-primitives>` holds the
   props of every instance and the other getter arguments of its items, such as `disabled`. The
   browser reads every block in the page, merges them by component and id, and removes them. A
   fragment loaded later brings its own block from its own collector. The ids a collector makes
   carry a random segment of their own, so they never collide with those of the page.

`mountAll()` keeps watching the page: markup that arrives later (a view transition, HTMX, a
`fetch()`) mounts, and an instance whose markup left is destroyed.

## Without Astro

Create a collector per page, render with it, and put its block anywhere in the page:

```ts
import { createCollector } from 'vanilla-primitives/ssr';
import { Tabs } from 'vanilla-primitives/tabs';

const collector = createCollector();
const tabs = Tabs.ssr(collector, { defaultValue: 'one' });
// spread tabs.root(), tabs.trigger({ value: 'one' }), … onto your elements, then:
const head = collector.toScript();
```

## Your own components

`defineComponent()` turns any Zag package into a component:

```ts
import * as carousel from '@zag-js/carousel';
import { defineComponent } from 'vanilla-primitives';

export class Carousel extends defineComponent('carousel', carousel) {}
```

Override a method to change what a part gets:

- `getPartArgs(part, el)`: the arguments the getter of `part` gets for an element.
- `getPartProps(part, args)`: the props of `part`, on the server and in the browser.
- `ssrPartProps(part, args)`: what only the server writes, when the browser renders a part with
  more than its own machine.
- `transformProps(props)`, `render()`, `destroy()`: as on `Component`.

For a machine of your own, extend `Component` and write `initMachine()`, `initApi()` and
`render()`.
