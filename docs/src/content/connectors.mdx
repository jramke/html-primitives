---
layout: ../layouts/Docs.astro
title: Write a connector
description: A few helpers bring vanilla-primitives to Twig, Blade, Rails or any template engine.
---

A connector does three things in your server language: collect the props of each component, write
the markers of its parts, and put the props and the paint script into the head. This guide builds
one for Twig, the one `examples/php` uses. fluid-primitives is the same for TYPO3 Fluid.

## In a template

```twig
{% set tabs = component('tabs', { defaultValue: 'one' }) %}

<div {{ tabs.root() }}>
    <button {{ tabs.trigger({ value: 'one' }) }}>One</button>
    <div {{ tabs.content({ value: 'one' }) }}>First</div>
</div>
```

`tabs.trigger({ value: 'one' })` writes `data-tabs-trigger="<id>" data-value="one"`. No state:
the paint script writes it.

## Collect the props

One collector per request. `component()` registers an instance and returns an object whose every
method is a part:

```php
final class Component
{
    public function __construct(
        private readonly Collector $collector,
        public readonly string $name,
        public readonly string $id,
    ) {}

    public function __call(string $part, array $arguments): Markup
    {
        $args = $arguments[0] ?? [];
        $attributes = ['data-' . kebab($this->name) . '-' . kebab($part) => $this->id];

        $value = $args['value'] ?? $args['item']['value'] ?? null;
        unset($args['value'], $args['item']);
        if ($value !== null) {
            // the other arguments of an item, `disabled`, go with the props
            $attributes['data-value'] = (string) $value;
            if ($args !== []) $this->collector->addItem($this->name, $this->id, (string) $value, $args);
        } else {
            // the keys of a part: { orientation: 'horizontal' }
            foreach ($args as $key => $arg) $attributes['data-' . kebab($key)] = (string) $arg;
        }

        return new Markup(attributes_to_html($attributes), 'UTF-8');
    }
}
```

- Component names are camelCase: `toggleGroup`, the attributes kebab-case: `data-toggle-group-item`.
- A part without a value takes it from the closest part around it: an item's trigger needs none.
- `Collector::toScript()` writes `{"components":{"tabs":{"<id>":{"props":{…},"items":{…}}}}}` as a
  `<script type="application/json" data-vanilla-primitives>`. Encode with `JSON_HEX_TAG`, so no prop
  can close the element.

The full Collector, Component and Twig extension are in
[`examples/php/src`](https://github.com/jramke/vanilla-primitives/tree/main/examples/php/src).

## Paint before the components mount

`node_modules/vanilla-primitives/dist/paint/` holds a runtime and one snippet per component, named
after it. Inline the runtime and the snippets of the components the page rendered:

```php
public function paintScript(string $dir): string
{
    $snippets = [];
    foreach (array_keys($this->components) as $component) {
        // a component without a paint function has no snippet
        if (is_file("$dir/$component.js")) $snippets[] = file_get_contents("$dir/$component.js");
    }
    if ($snippets === []) return '';
    $code = implode("\n", [file_get_contents("$dir/runtime.js"), ...$snippets]);

    return '<script>' . str_replace('</script', '<\/script', $code) . '</script>';
}
```

Render the body first and the layout last, so the collector is complete when the head is written:

```php
$body = $twig->render('page.twig');
echo $twig->render('layout.twig', ['body' => $body]);
```

```twig
<head>
    {{ hydration_data() }}
    {{ paint_script() }}
    <script type="module" src="/build/components.js"></script>
</head>
```

Inline it rather than linking the files: a file costs a round trip before the first paint. See
[Render, paint, hydrate](/lifecycle#paint) for what it covers.

## Inputs before they mount

The paint script writes state, not the attributes Zag adds once: give the hidden inputs of a switch,
a checkbox or a select their `type` and `name` and keep them out of sight, as the Twig examples on
the component pages do.

```twig
<input {{ toggle.hiddenInput() }} type="checkbox" name="releases" class="visually-hidden" />
```

## Mount in the browser

```ts
import { mountAll } from 'vanilla-primitives';
import { Tabs } from 'vanilla-primitives/tabs';

mountAll('tabs', ({ props }) => new Tabs(props).init());
```

One bundle for every page: the hydration data says what is on it.
