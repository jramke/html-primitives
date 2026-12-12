---
layout: ../layouts/Docs.astro
title: API
description: The functions and classes of vanilla-primitives.
---

## In the browser

`import { … } from 'vanilla-primitives'`

| Name                                         | What it does                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `mountAll(name, callback)`                   | Mounts every instance of a component, and follows the page as markup arrives and leaves                    |
| `mount(name, id, callback)`                  | Mounts one instance, also one rendered with `{ autoMount: false }`                                         |
| `getInstance(name, id)`                      | The mounted instance                                                                                       |
| `mountWithin(el)`, `destroyWithin(el)`       | Mounts or destroys what is inside an element right away                                                    |
| `new Template(templateEl, { value })`        | Clones a `<template>` for an item from client state                                                        |
| `new ComponentHydrator(name, id)`            | Finds the parts of an instance: `query()`, `queryAll()`, `selector()`                                      |
| `toListCollection(wire)`                     | Turns the wire shape of a collection into Zag's `ListCollection`                                           |
| `startPainting(paints)`, `paintPage(paints)` | From `vanilla-primitives/paint`: write the initial state before mounting, while the page parses or at once |
| `debug()`                                    | Puts the hydration data and the instances on `window.vanillaPrimitives`                                    |

The callback of `mountAll()` gets `{ id, props, autoMount, createHydrator }` and returns the
instance. One that returns nothing runs once per instance, for a piece of the page without a class.

An instance has `api` (Zag's), `machine`, `hydrator`, `updateProps(props)`, `refresh()` and
`destroy()`.

## On the server

`import { createCollector } from 'vanilla-primitives/ssr'`

| Name                                  | What it does                                                       |
| ------------------------------------- | ------------------------------------------------------------------ |
| `createCollector()`                   | Collects the hydration data of a page or a fragment                |
| `collector.toScript()`                | The hydration data block, written once the page rendered           |
| `collector.add(name, { props })`      | Registers an instance of a component without `ssr()`, like Toaster |
| `Tabs.ssr(collector, props, options)` | Renders an instance: one getter per part                           |

What `ssr()` returns:

| Member                    | What it is                                                               |
| ------------------------- | ------------------------------------------------------------------------ |
| `trigger(args)`, …        | The attributes of a part, for the arguments of Zag's `getTriggerProps()` |
| `text(part, placeholder)` | The text of a part that shows one, such as a value text                  |
| `part(name, keys)`        | The marker of a part that is no Zag getter, such as a `<template>`       |
| `id`, `api`               | The id of the instance and Zag's api in its initial state                |

`options` takes `autoMount: false` (mount it with `mount()`) and `stencil: true` (inside a
`<template>`). Props must be JSON: functions and class instances are passed in the browser.

## Paint

`import { … } from 'vanilla-primitives/paint'`. Prebuilt: `dist/paint/runtime.js` plus
`dist/paint/<component>.js` per component, or `dist/paint.iife.js` with every paint function.

| Name                     | What it does                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `startPainting(paints)`  | Paints each component as the parser adds its markup, until the page is parsed                                                                     |
| `paintPage(paints)`      | Paints every component in the page at once                                                                                                        |
| `accordion`, `tabs`, …   | The paint functions, by component; `paints` holds all of them                                                                                     |
| `paintScript(collector)` | From `vanilla-primitives/paint-script`, Node only: the runtime and the snippets of the components a page renders without state, as one `<script>` |

A paint function of your own is `{ attributes, styles, texts, paint(context) }`: `paint` gets the
props, the items, the parts of the instance and the key of an element, and writes the initial state.
The other fields name what it writes, to test it against Zag. An instance with `ssr: true` in the
block is left alone.

## Define a component

```ts
import * as carousel from '@zag-js/carousel';
import { defineComponent } from 'vanilla-primitives';

export class Carousel extends defineComponent('carousel', carousel) {}
```

The options declare what the markup cannot say by itself, typed by Zag's api:

```ts
defineComponent('scrollArea', scrollArea, {
    keys: { scrollbar: ['orientation'] },
    texts: { valueText: api => api.valueAsString },
});
```

- `keys`: the arguments that tell the elements of a part apart, read from `data-<key>`.
- `texts`: the text a part shows, written on every render.

To change what a part gets, override `getPartArgs(part, el)`, `getPartProps(part, args)` or
`ssrPartProps(part, args)`. For a machine of your own, extend `Component` and write
`initMachine()`, `initApi()` and `render()`.
