# HTML Primitives

Accessible components for every server. Your server writes the HTML, in any language. HTML Primitives makes it work.

Dialogs, menus, comboboxes, date pickers, forms and 50 more. Unstyled, on your own elements, powered by the state
machines of [Zag.js](https://zagjs.com).

```sh
npm install html-primitives
```

## One contract, two sides

**The server writes what it knows**: the elements, which one is which part, and what shows first.

```html
<script type="application/json" data-html-primitives>
    { "components": { "tabs": { "me": { "props": { "id": "me", "defaultValue": "work" } } } } }
</script>

<div data-tabs-root="me">
    <div data-tabs-list="me">
        <button data-tabs-trigger="me" data-value="work" aria-selected="true">Work</button>
        <button data-tabs-trigger="me" data-value="life">Life</button>
    </div>
    <div data-tabs-content="me" data-value="work">Things I made.</div>
    <div data-tabs-content="me" data-value="life" hidden>Who I am.</div>
</div>
```

**The browser adds what only it can**: focus, keyboard, ARIA, position and everything that moves.

```ts
import { mountAll } from 'html-primitives';
import { Tabs } from 'html-primitives/tabs';

mountAll('tabs', ({ props }) => new Tabs(props).init());
```

The page looks right before the script runs, and nothing jumps when it does. Markup that arrives later, from HTMX, Turbo
or a `fetch()`, mounts by itself.

## In any language

What a server writes is data. `html-primitives/contract.json` lists every part of every component, with the rule that
turns each attribute on. One small function in PHP, Ruby, Python or Go reads it and renders all of them, and
`html-primitives/contract-cases.json` tests that function.

- [`examples/php`](examples/php) has the function, for Twig: copy or translate it.
- [fluid-primitives](https://fluid-primitives.com) is a complete connector, for TYPO3 Fluid.

## In Node

With Astro or any JSX there is nothing to build. `ssr()` runs the machine on the server and returns the attributes:

```astro
---
import { Tabs } from 'html-primitives/tabs';

const tabs = Tabs.ssr(Astro.locals.collector, { defaultValue: 'work' });
---

<button {...tabs.trigger({ value: 'work' })}>Work</button>
<div {...tabs.content({ value: 'work' })}>Things I made.</div>
```

The collector writes the block of props, from [a small middleware](docs/src/content/install.mdx).

## Docs

A page per component and the guides are in [`docs/`](docs):
[how it works](docs/src/content/lifecycle.mdx),
[any server language](docs/src/content/connectors.mdx),
[the contract](docs/src/content/contract.mdx),
[forms](docs/src/content/forms.mdx),
[composition](docs/src/content/composition.mdx) and
[your own components](docs/src/content/custom-components.mdx).
