---
layout: ../layouts/Docs.astro
title: Install
description: 'One package, two ways to render: with state in Node, without state anywhere else.'
---

## Install the package

```sh
npm install vanilla-primitives
```

The `@zag-js` packages come with it, at one exact version.

## With Astro: render with state

A middleware gives every page a collector and writes the hydration data once the page rendered,
since Astro renders the head of a layout before the components in its slot:

```ts
// src/middleware.ts
import { defineMiddleware } from 'astro:middleware';
import { createCollector } from 'vanilla-primitives/ssr';

export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.vanillaPrimitives = collector;
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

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

Render a component and mount it:

```astro
---
import { Tabs } from 'vanilla-primitives/tabs';

const tabs = Tabs.ssr(Astro.locals.vanillaPrimitives, { defaultValue: 'one' });
---

<div {...tabs.root()}>
    <div {...tabs.list()}>
        <button {...tabs.trigger({ value: 'one' })}>One</button>
        <button {...tabs.trigger({ value: 'two' })}>Two</button>
    </div>
    <div {...tabs.content({ value: 'one' })}>First</div>
    <div {...tabs.content({ value: 'two' })}>Second</div>
</div>

<script>
    import { mountAll } from 'vanilla-primitives';
    import { Tabs } from 'vanilla-primitives/tabs';

    mountAll('tabs', ({ props }) => new Tabs(props).init());
</script>
```

Every getter takes the arguments of Zag's `get<Part>Props()`, typed from Zag. Callbacks only exist
in the browser, so you add them in the callback of `mountAll()`:

```ts
mountAll('tabs', ({ props }) =>
    new Tabs({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
);
```

## With any other server: render without state

Your templates write the markers and the props, and the paint script in the head writes the initial
state. The head of a page:

```html
<script type="application/json" data-vanilla-primitives>
    { "components": { "tabs": { "t": { "props": { "id": "t", "defaultValue": "one" } } } } }
</script>
<script>
    /* inlined: dist/paint/runtime.js and dist/paint/tabs.js of the package */
</script>
<script type="module" src="/build/components.js"></script>
```

And its body, with no state in it:

```html
<div data-tabs-root="t">
    <div data-tabs-list="t">
        <button data-tabs-trigger="t" data-value="one">One</button>
        <button data-tabs-trigger="t" data-value="two">Two</button>
    </div>
    <div data-tabs-content="t" data-value="one">First</div>
    <div data-tabs-content="t" data-value="two">Second</div>
</div>
```

`components.js` holds the same `mountAll()` calls as above. To write the markers and the block from
your server language, see [Write a connector](/connectors).
