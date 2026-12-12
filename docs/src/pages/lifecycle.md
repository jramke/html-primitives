---
layout: ../layouts/Docs.astro
title: Lifecycle
description: Render on the server, collect the props, send them, hydrate.
---

## On the server

1. **Create a collector**, one per request: `createCollector()`.
2. **Render a component**: `Tabs.ssr(collector, props)` builds the machine without starting it and
   registers the props of the instance.
3. **Spread the parts**: `tabs.trigger({ value })` returns the attributes Zag gives that part in its
   initial state - `id`, `aria-*`, `data-state`, `hidden` - and the marker `data-tabs-trigger="<id>"`.
4. **Write the block last**: `collector.toScript()` returns one
   `<script type="application/json" data-vanilla-primitives>` with every instance. The getters add
   to it while they run, so write it once the page rendered.

## Before the first paint

A server that writes only markers and props loads the paint script in the head: it writes the
initial state of each component from its props as the parser reaches it, before the browser paints
it. An instance rendered with the server getters carries `ssr: true` and is left alone, its attributes
are Zag's already.

## In the browser

1. `mountAll('tabs', callback)` reads every block of the page, merges them and removes them.
2. The callback runs once per instance: `({ props }) => new Tabs(props).init()`.
3. `init()` builds the machine, renders and starts it. Rendering finds every part by its marker,
   anywhere in the document, and spreads Zag's props onto it. The server wrote the same attributes,
   so the page does not flash.
4. Every state change renders again.

## While the page changes

- **Markup that arrives** - a view transition, HTMX, a `fetch()` - brings its own block, and its
  instances mount.
- **Markup that leaves** is destroyed once every element of an instance is gone. Put back in time,
  it keeps its state.
- `mountWithin(element)` and `destroyWithin(element)` do it right away.

## Parts, keys and items

The browser calls a part's getter with the arguments it finds for its element:

- **Keys** tell two elements of one part apart: `value` and `index`, and what a component declares,
  such as the `orientation` of a scrollbar. A key is read from `data-<key>`, which Zag writes itself
  for most.
- **Inheritance**: a part without a key takes it from the closest part of the same instance around
  it, the way an item passes its value to its trigger.
- **Items**: the other arguments of an item, such as `disabled`, come from the hydration data.

## Items from client state

Render one item into a `<template>`, its components with `{ stencil: true }`, and clone it in the
browser with `new Template(templateElement, { value })`. Every clone gets ids of its own and mounts
once it is in the page.
