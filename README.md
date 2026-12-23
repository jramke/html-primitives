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

More than 50 UI components for HTML that a server renders, such as dialogs, selects, comboboxes, date pickers and
forms. You write the elements and the styles, in PHP, Ruby, Astro or whatever renders your pages. html-primitives adds the
behaviour in the browser, with the state machines of [Zag.js](https://zagjs.com).

If your app is written in React, Vue, Solid or Svelte, take [Ark UI](https://ark-ui.com), which runs the same machines.
With both of them a team can pick the framework for each project and still have one UI layer.
[Why](docs/src/content/why.mdx) explains the idea.

```sh
npm install html-primitives
```

## How it looks

Your server renders the elements, marks each part, and writes the props into the page as JSON. What is closed is `hidden`,
so the page looks right before any script runs:

```html
<script type="application/json" data-html-primitives>
    {
        "components": {
            "tabs": { "product": { "props": { "id": "product", "defaultValue": "shipping" } } }
        }
    }
</script>

<div data-tabs-root="product">
    <div data-tabs-list="product">
        <button data-tabs-trigger="product" data-value="shipping" aria-selected="true">
            Shipping
        </button>
        <button data-tabs-trigger="product" data-value="returns">Returns</button>
    </div>
    <div data-tabs-content="product" data-value="shipping">Delivered in 2 to 3 working days.</div>
    <div data-tabs-content="product" data-value="returns" hidden>Send it back within 30 days.</div>
</div>
```

In the browser, one line starts all tabs on the page, and also the ones that arrive later through HTMX, Turbo or a
`fetch()`:

```ts
import { mountAll } from 'html-primitives';
import { Tabs } from 'html-primitives/tabs';

mountAll('tabs', ({ props }) => new Tabs(props).init());
```

You rarely write those attributes by hand. In Astro and JSX, `Tabs.ssr()` returns them. For other languages
`html-primitives/contract.json` describes the first state of every component as data, and one function in your language
reads it. [`examples/php`](examples/php) has that function for Twig, and
[Fluid Primitives](https://fluid-primitives.com) builds on this package for TYPO3 Fluid.

## Docs

The docs site is in [`docs/`](docs). Start with [Install](docs/src/content/install.mdx) or
[Any server language](docs/src/content/connectors.mdx), and see [How it works](docs/src/content/lifecycle.mdx) for the
whole picture.
