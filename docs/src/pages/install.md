---
layout: ../layouts/Docs.astro
title: Install
description: Add vanilla-primitives to an Astro project in three files.
---

## Install the package

```sh
npm install vanilla-primitives
```

The `@zag-js` packages come with it, at one exact version.

## Write the hydration data last

Astro renders the head of a layout before the components in its slot, so a middleware writes the
hydration data once the page rendered. It is a few lines you own:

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

Astro runs the middleware for prerendered pages too.

## Render a component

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

Every getter takes the arguments of Zag's `get<Part>Props()`, typed from Zag. Style a part with the
attributes Zag renders: `[data-tabs-trigger][aria-selected='true']`.

Callbacks only exist in the browser, so you add them in the callback of `mountAll()`:

```ts
mountAll('tabs', ({ props }) =>
    new Tabs({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
);
```

## Without Astro

Any renderer works the same way: a collector per request, the block into the page once the page
rendered. In HTML you write yourself, the markers and the block are yours to write, see
[Write a connector](/connectors).
