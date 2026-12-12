# Changelog

## Unreleased

### Core

- `vanilla-primitives/paint` writes the initial state of a component from its props before the
  browser paints it, so a server writes markers and props only. `dist/paint.iife.js` (1.6 kB) is
  the prebuilt script for the head. Accordion, Collapsible, Tabs, Switch, Checkbox, Toggle,
  ToggleGroup, RadioGroup, and closed Dialog, Popover, Tooltip and Menu.
- An instance rendered with `ssr()` carries `ssr: true` in the hydration data, which the paint
  script leaves alone.
- Parts that arrive after their instance mounted render when they arrive.

## 0.0.1

_2026-12-12_

The first release: Zag.js components for HTML that a server renders, without a UI framework.

### Core

- `defineComponent(name, zag, { keys, texts })` turns a Zag package into a component class.
  `Component` is the base for a machine of your own.
- `Tabs.ssr(collector, props, { autoMount, stencil })` returns the attributes of every part and
  `text(part)` and `part(name)`, and registers the props with a collector. Props must be JSON.
- `createCollector()` collects the hydration data of a page or fragment, `toScript()` writes it.
- `mountAll(name, callback)`, `mount()`, `getInstance()`, `mountWithin()`, `destroyWithin()`:
  mounting follows the page as markup arrives and leaves.
- Part arguments come from declared keys (`data-<key>`, inherited from the closest part of the
  same instance) and the items of the hydration data.
- `ComponentHydrator` finds the parts of an instance, `Template` clones a `<template>`,
  `toListCollection()` reads the wire shape of a collection, `debug()` exposes the hydration
  data on `window.vanillaPrimitives`.

### Components

- Accordion, Avatar, Checkbox, Clipboard, Collapsible, Combobox, Dialog, FileUpload, Menu,
  NavigationMenu, NumberInput, Pagination, PasswordInput, Popover, Progress, RadioGroup,
  RatingGroup, ScrollArea, Select, Slider, Switch, Tabs, Toast, Toaster, Toc, Toggle,
  ToggleGroup, Tooltip.
