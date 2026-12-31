<p align="center">
    <picture>
        <source
            media="(prefers-color-scheme: dark)"
            srcset="https://raw.githubusercontent.com/jramke/html-primitives/main/docs/public/logo-dark.svg"
        />
        <img src="docs/public/logo.svg" alt="" width="68" height="68" />
    </picture>
</p>

<h1 align="center">html-primitives</h1>

A way to build UI components on plain HTML, with more than 50 accessible ones to start from.

You don't need React to have good components. A dialog that takes care of the focus, a select that works with the
keyboard, parts you can style and combine the way you like: all of that works on HTML too, whether PHP, Rails or Astro
renders it. So pick the framework that fits your project, also one that isn't written in JavaScript.
[Why](https://ui.joostramke.com/why) has more about that.

```sh
npm install html-primitives
```

## Build a component

A component is HTML you wrote, with a name on each part, and a function that runs for it in the browser. This is a bar with
an announcement that people can close:

```html
<div data-announcement-root="summer-sale">
    Free delivery until Sunday.
    <button data-announcement-close="summer-sale">Close</button>
</div>
```

```ts
import { mountAll } from 'html-primitives';

mountAll('announcement', ({ part }) => {
    part('close').addEventListener('click', () => {
        part('root').hidden = true;
    });
});
```

Your server lists the components of a page in a small block of JSON, and `mountAll()` calls your function for each
announcement in it, also for one that HTMX or Turbo brings in later:

```html
<script type="application/json" data-html-primitives>
    { "components": { "announcement": { "summer-sale": { "props": { "id": "summer-sale" } } } } }
</script>
```

[Custom components](https://ui.joostramke.com/custom-components) goes on from here, up to a state machine of your own.

## Or take one that is ready

Closing a bar is easy, a date picker is not. That's why more than 50 [components](https://ui.joostramke.com/components) come
with it. You write the elements and the styles, as before. The keyboard, the focus and what a screen reader says are done by
a state machine from [Zag.js](https://zagjs.com). These are the tabs of a product page, shortened to the parts that matter:

```html
<button data-tabs-trigger="product" data-value="shipping" aria-selected="true">Shipping</button>
<button data-tabs-trigger="product" data-value="returns">Returns</button>

<div data-tabs-content="product" data-value="shipping">Delivered in 2 to 3 working days.</div>
<div data-tabs-content="product" data-value="returns" hidden>Send it back within 30 days.</div>
```

```ts
import { Tabs } from 'html-primitives/tabs';

mountAll('tabs', ({ props }) => new Tabs(props).init());
```

`mountAll()` alone is about 2 kB (gzip). The components start at 13 kB, and 12 kB of that is there once, however many you use.
[The list](https://ui.joostramke.com/components) has the size of each.

## Make it your own

You rarely write all these attributes by hand. In Astro and JSX, `Tabs.ssr()` returns them, and for PHP, Ruby and other
languages there is [a guide](https://ui.joostramke.com/connectors) to a small helper that does the same.
[`examples/php`](examples/php) has one for Twig, and [Fluid Primitives](https://fluid-primitives.com) builds on this package
for TYPO3 Fluid.

Most of the time you write the attributes once for each component, in a file of your project, and your pages use that one:

```astro
<Tooltip.Root>
    <Tooltip.Trigger as={Button}>Delivery time</Tooltip.Trigger>
    <Tooltip.Content>Delivered in 2 to 3 working days</Tooltip.Content>
</Tooltip.Root>
```

If you know [shadcn/ui](https://ui.shadcn.com), this is the same idea for any template language. The files are yours, with
your styles in them, and they can be Blade, Twig or Astro.
[Your design system](https://ui.joostramke.com/design-system) shows how to write them, and
[A todo app](https://ui.joostramke.com/todo-app) what it looks like when there is a lot of state.

## Is it for you?

If a server renders your HTML and you have a design of your own, probably yes. It helps most when your projects run on
different stacks, because the components are the same in all of them.

If your app is written in React, Vue, Solid or Svelte anyway, take [Ark UI](https://ark-ui.com), which runs the same state
machines. For React there is also [Base UI](https://base-ui.com).

## Docs

Everything else is on [ui.joostramke.com](https://ui.joostramke.com). Start with
[Install](https://ui.joostramke.com/install), or see [How it works](https://ui.joostramke.com/lifecycle) for the whole
picture. The source of the site is in [`docs/`](docs).
