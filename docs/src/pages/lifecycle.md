---
layout: ../layouts/Docs.astro
title: Render, paint, hydrate
description: The way a component goes from the server to the browser, with or without state on the server.
---

```
Astro, JSX, Node      render with state ─────────────► hydrate
PHP, Rails, Fluid     render markers + props ─► paint ─► hydrate
```

## Render with state

A server that runs JavaScript runs Zag: the server getters return the attributes of every part in
its initial state.

1. **Create a collector** per request: `createCollector()`.
2. **Render a component**: `Tabs.ssr(collector, props)` builds the machine without starting it and
   registers the props of the instance, marked `ssr: true`.
3. **Spread the parts**: `tabs.trigger({ value })` returns `id`, `aria-*`, `data-state`, `hidden`
   and the marker `data-tabs-trigger="<id>"`.
4. **Write the block last**: `collector.toScript()` once the page rendered, the getters add to it
   while they run.

The page is final before any script runs.

## Render without state

Any other server writes what a template engine can:

1. **The markers** of the parts, `data-tabs-trigger="<id>"`, and the key of a part that exists once
   per item, `data-value`.
2. **The props** of every instance, in one block in the head.
3. **The paint script** after the block: the runtime and the snippets of the components on the
   page.

The server computes no state. See [Write a connector](/connectors) for the three helpers.

## Paint

The paint script runs while the page parses. As the parser adds the markup of a component, it reads
the component's props from the block and writes its initial state - `hidden`, `data-state`,
`aria-expanded`, the value text of a select, the range of a slider - before the browser paints it.
It leaves an instance rendered with state alone.

It covers Accordion, Collapsible, Tabs, Select, Combobox, Slider, Switch, Checkbox, Toggle,
ToggleGroup, RadioGroup, and closed Dialog, Popover, Tooltip and Menu. The library's tests hold
every attribute, style and text it writes against the ones Zag writes for the same props.

- An open Popover, Tooltip, Menu, Select or Combobox stays to its component: its position is only
  known once it mounts.
- Indicators and Slider's thumbs show once their component measured them, as with the server getters.
- Every other component shows the markup the server wrote until it mounts.

A page with 200 components and about 3000 parts paints in 25 ms on a desktop and 55 ms on a slow
phone. Inline the script: as a file it costs one round trip before the first paint until it is
cached.

## Hydrate

1. `mountAll('tabs', callback)` reads every block of the page, merges them and removes them.
2. The callback runs once per instance: `({ props }) => new Tabs(props).init()`. Callbacks only exist
   in the browser, so you add them here.
3. `init()` builds the machine, renders and starts it. Rendering finds every part by its marker,
   anywhere in the document, and spreads Zag's props onto it. The server or the paint script wrote
   the same attributes, so nothing visible changes.
4. Every state change renders again.

## While the page changes

- **Markup that arrives** - a view transition, HTMX, a `fetch()` - brings its own block, and its
  instances mount. Parts of a mounted instance render when they arrive.
- **Markup that leaves** is destroyed once every element of an instance is gone. Put back in time,
  it keeps its state.
- `mountWithin(element)` and `destroyWithin(element)` do it right away.

## Parts, keys and items

- **Keys** tell two elements of one part apart: `value` and `index`, and what a component declares,
  such as the `orientation` of a scrollbar. A key is read from `data-<key>`.
- **Inheritance**: a part without a key takes it from the closest part of the same instance around
  it, the way an item passes its value to its trigger.
- **Items**: the other arguments of an item, such as `disabled`, come from the block, by value.

## Items from client state

Render one item into a `<template>`, its components with `{ stencil: true }`, and clone it in the
browser with `new Template(templateElement, { value })`. Every clone gets ids of its own and mounts
once it is in the page.
