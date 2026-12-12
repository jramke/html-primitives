---
layout: ../layouts/Docs.astro
title: Write a connector
description: Three helpers bring vanilla-primitives to Laravel, Symfony, Rails or any template engine.
---

The browser needs three things from the HTML, so a connector is three helpers in your server
language. fluid-primitives is the full version for TYPO3 Fluid. This guide uses PHP, the same
helpers work in Ruby, Python or Go.

## Collect the hydration data

One collector per request. A component registers its props, and the page writes the block last:

```php
final class Collector
{
    private array $components = [];

    public function add(string $component, string $id, array $props = [], array $items = []): string
    {
        $entry = ['props' => (object) ['id' => $id, ...$props]];
        if ($items !== []) {
            $entry['items'] = (object) array_map(fn (array $args) => (object) $args, $items);
        }
        $this->components[$component][$id] = (object) $entry;

        return $id;
    }

    public function toScript(): string
    {
        if ($this->components === []) {
            return '';
        }
        // JSON_HEX_TAG: no prop can close the script element
        $json = json_encode(['components' => $this->components], JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);

        return '<script type="application/json" data-vanilla-primitives>' . $json . '</script>';
    }
}
```

- Component names are camelCase: `toggleGroup`.
- `items` carries the arguments of an item other than its value, by value:
  `['two' => ['disabled' => true]]`.
- Render the body first and the layout last, so the block is complete:
  `ob_start()` in plain PHP, a section or a stack in Blade, a `content_for` in Rails.

## Mark the parts

The part helper writes the marker of a part and its key. In fluid-primitives, this is the
`ui:ref` ViewHelper:

```php
function part(string $component, string $part, string $id, ?string $value = null): string
{
    $kebab = fn (string $name) => strtolower(preg_replace('/([a-z])([A-Z])/', '$1-$2', $name));
    $attributes = sprintf('data-%s-%s="%s"', $kebab($component), $kebab($part), e($id));

    return $value === null ? $attributes : $attributes . sprintf(' data-value="%s"', e($value));
}
```

```blade
<div {!! part('accordion', 'root', $id) !!}>
    @foreach ($items as $item)
        <div {!! part('accordion', 'item', $id, $item['value']) !!}>
            <button {!! part('accordion', 'itemTrigger', $id) !!}>{{ $item['title'] }}</button>
            <div {!! part('accordion', 'itemContent', $id) !!}>
                {{ $item['body'] }}
            </div>
        </div>
    @endforeach
</div>
```

The trigger and the content take their value from the item around them. There is no state in the
template: the paint script writes the initial state, the components every other attribute.

## Paint before the components mount

Put the paint script of the library into the head, after the hydration data. It writes the initial
state of each component from its props as the parser reaches it, so your templates write markers and
keys only, and no helper of yours computes state:

`node_modules/vanilla-primitives/dist/paint/` holds the runtime and one snippet per component. Inline
the runtime and the snippets of the components the page rendered, which your collector knows:

```php
public function paintScript(string $dir): string
{
    $snippets = [];
    foreach (array_keys($this->components) as $component) {
        // a component without a paint function has no snippet
        if (is_file("$dir/$component.js")) {
            $snippets[] = file_get_contents("$dir/$component.js");
        }
    }
    if ($snippets === []) {
        return '';
    }
    $code = implode("\n", [file_get_contents("$dir/runtime.js"), ...$snippets]);

    return '<script>' . str_replace('</script', '<\\/script', $code) . '</script>';
}
```

```blade
<head>
    {!! $collector->toScript() !!}
    {!! $collector->paintScript(base_path('node_modules/vanilla-primitives/dist/paint')) !!}
    @vite('resources/js/components.ts')
</head>
```

A page with Accordion and Tabs inlines about 1.9 kB. Inline it rather than linking the files: a file
costs a round trip before the first paint until it is cached. See
[Render, paint, hydrate](/lifecycle#paint) for what it covers.

## Mount in the browser

```ts
import { mountAll } from 'vanilla-primitives';
import { Accordion } from 'vanilla-primitives/accordion';

mountAll('accordion', ({ props }) => new Accordion(props).init());
```

Bundle it with any tool, or load it as a module. The same entry works for every page, the hydration
data says what is on it.

## Check it against the server getters

The server getters in Node give the exact attributes of every part in its initial state. Rendering
both and comparing them tells you whether your templates write what Zag would: fluid-primitives runs
such fixtures in its tests.
