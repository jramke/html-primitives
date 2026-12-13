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

A middleware gives every page a collector and writes its data into the head once the page rendered:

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

The getters take the arguments of Zag's `get<Part>Props()`, typed from Zag. Callbacks only exist in
the browser, so add them in `mountAll()`:

```ts
mountAll('tabs', ({ props }) =>
    new Tabs({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
);
```

## With any other server: render without state

Your templates write the markers and the props, the paint script in the head writes the first state.
With the [Twig connector](/connectors):

```twig
{% set tabs = component('tabs', { defaultValue: 'one' }) %}

<div {{ tabs.root() }}>
    <div {{ tabs.list() }}>
        <button {{ tabs.trigger({ value: 'one' }) }}>One</button>
        <button {{ tabs.trigger({ value: 'two' }) }}>Two</button>
    </div>
    <div {{ tabs.content({ value: 'one' }) }}>First</div>
    <div {{ tabs.content({ value: 'two' }) }}>Second</div>
</div>
```

The head gets the props and the paint script, your bundle the same `mountAll()` calls as above:

```twig
<head>
    {{ hydration_data() }}
    {{ paint_script() }}
    <script type="module" src="/build/components.js"></script>
</head>
```

## While you develop

In a dev server that sets `process.env.NODE_ENV` to `development` - Vite, Astro, webpack - `debug()`
turns itself on: the hydration data and the instances are on `window.vanillaPrimitives`, and a
component that looked different before it mounted gets a warning with the part and the attribute.
