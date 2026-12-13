---
layout: ../layouts/Docs.astro
title: Render, paint, hydrate
description: How a component gets from the server to a working element in the browser, with or without state on the server.
---

The browser shows HTML as it arrives, long before a module script runs. So the HTML of a component
has to be in its initial state already - closed content hidden, the selected tab marked - or the
page flashes until the components mount. There are two ways to get it there:

```
Astro, JSX, Node      render with state ─────────────► hydrate
PHP, Rails, Fluid     render markers + props ─► paint ─► hydrate
```

| Your server                       | Initial state written by                | Cost in the browser |
| --------------------------------- | --------------------------------------- | ------------------- |
| runs JavaScript                   | Zag, on the server                      | none                |
| any other language, or plain HTML | the paint script, while the page parses | 1–2 kB, a few ms    |

Both send the props of every component as one JSON block, and both end the same way: the
components mount and take over.

## Render with state

A server that runs JavaScript runs Zag itself, so the HTML is final before any script runs.

1. **Create a collector** per request: `createCollector()`.
2. **Render a component**: `Tabs.ssr(collector, props)` builds the machine without starting it and
   records the props of the instance in the collector.
3. **Spread the parts**: `tabs.trigger({ value })` returns `id`, `aria-*`, `data-state`, `hidden`
   and the marker `data-tabs-trigger="<id>"`.
4. **Write the block last**: `collector.toScript()` once the page rendered, since the getters add to
   it while they run.

## Render without state

A template engine can write what does not change: which element is which part, and the props.

1. **The marker** of every part, `data-tabs-trigger="<id>"`, and the key of a part that exists once
   per item, `data-value`.
2. **The props** of every instance, in one block in the head.
3. **The paint script** after the block.

The server computes no state: no `hidden`, no `aria-expanded`, no `data-state`. See
[Write a connector](/connectors) for the helpers in your language.

## Paint

The paint script holds the initial state of each component as a small function of its props: which
content shows for a `defaultValue`, which item is selected, where a slider's range starts. While the
page parses, it watches the elements the parser adds. For each part of a component, it reads the
component's props from the block and writes that state - before the browser shows the element.

It comes in pieces, in `dist/paint/` of the package:

- **`runtime.js`**, 1.0 kB gzipped: reads the block, watches the parser, stops once the page is
  parsed.
- **One snippet per component**, 0.35–1.5 kB: `tabs.js`, `select.js`, …

Inline the runtime and the snippets of the components on the page, which your collector knows:
`paintScript()` in the [connector](/connectors#paint-before-the-components-mount) does it in PHP.
Only the runtime has to come first: a snippet that runs after the parser reached its component paints it right away.
`dist/paint.iife.js` holds everything in one file, 5.5 kB.

### What it covers

Accordion, Avatar, Checkbox, Collapsible, Combobox, FileUpload, Pagination, Progress, RadioGroup,
RatingGroup, ScrollArea, Select, Slider, Switch, Tabs, Toggle, ToggleGroup, and closed Dialog, Popover, Tooltip
and Menu. Besides attributes it writes the styles Zag sets: hidden inputs out of sight, a
scroll area's layout, a collapsed size, a progress bar's width. The library's tests render each
component with Zag and with the paint function, and compare every attribute, style and text.

- An open Popover, Tooltip, Menu, Select or Combobox waits for its component: its position is only
  known once it mounts.
- Slider's thumbs show once their component measured them, as with the server getters.
- Every other component shows the markup the server wrote until it mounts.

### What only the browser knows

Some of the first state depends on layout or the network, so no server can write it: the place of
the Tabs and RadioGroup indicator, and whether an Avatar's image loaded. Their paint functions
measure the indicator under the selected item and show the image once it loaded, before the
component mounts.

A component rendered with state carries `ssr: true` in the block. The paint script leaves its state
alone and still runs this step. So a server that renders with state inlines the runtime and the
snippets of these three components, if the page has them.

In development, `debug()` warns when an instance mounting changes how one of its parts looks -
`hidden`, `data-state`, `aria-expanded`, … - and names the part and the attribute. That catches a
component without a paint function, a template that writes a state of its own, and props in the
browser that differ from the ones in the block.

### What it costs

A page with 200 components and about 3000 parts, in Chrome:

|                                   | Desktop | Slow phone (4x CPU, 150 ms round trip) |
| --------------------------------- | ------- | -------------------------------------- |
| Painting, while the page parses   | 25 ms   | 55 ms                                  |
| First contentful paint, inlined   | +20 ms  | +56 ms                                 |
| First contentful paint, as a file | +20 ms  | +276 ms until cached: one round trip   |

That is about 0.1 ms per component on a desktop. Inline the script.

## Hydrate

1. `mountAll('tabs', callback)` reads every block of the page, merges them and removes them.
2. The callback runs once per instance: `({ props }) => new Tabs(props).init()`. Callbacks only exist
   in the browser, so you add them here.
3. `init()` builds the machine, renders and starts it. Rendering finds every part by its marker,
   anywhere in the document, and spreads Zag's props onto it. The server or the paint script wrote
   the same initial state, so nothing visible changes.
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
