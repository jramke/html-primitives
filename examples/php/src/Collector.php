<?php

declare(strict_types=1);

namespace VanillaPrimitives\Example;

/**
 * Collects the hydration data of one page while it renders, and writes it as the block the browser
 * reads. Create one per request.
 */
final class Collector
{
    /** @var array<string, array<string, array{props: array<string, mixed>, items?: array<string, array<string, mixed>>, autoMount?: false, stencil?: true}>> */
    private array $components = [];

    /**
     * Registers an instance and returns its id: `props['id']`, or a new one.
     *
     * @param string $component The camelCase name, e.g. `toggleGroup`.
     * @param array<string, mixed> $props The props of the machine.
     * @param array{autoMount?: bool, stencil?: bool} $options
     */
    public function add(string $component, array $props = [], array $options = []): string
    {
        $id = (string) ($props['id'] ?? $component . '-' . bin2hex(random_bytes(4)));
        $entry = ['props' => ['id' => $id, ...$props]];
        if (($options['autoMount'] ?? true) === false) {
            $entry['autoMount'] = false;
        }
        if ($options['stencil'] ?? false) {
            $entry['stencil'] = true;
        }
        $this->components[$component][$id] = $entry;

        return $id;
    }

    /**
     * Records the other arguments of an item, by its value: `disabled`, a menu item's `checked`, …
     *
     * @param array<string, mixed> $arguments
     */
    public function addItem(string $component, string $id, string $value, array $arguments): void
    {
        $this->components[$component][$id]['items'][$value] = [
            ...$this->components[$component][$id]['items'][$value] ?? [],
            ...$arguments,
        ];
    }

    /** The hydration data block, or '' when nothing was collected. Call it after the page rendered. */
    /** @var list<string> the HTML of every portal, for the end of the body */
    private array $portals = [];

    /** Keeps HTML for the end of the body, see `portals()`. */
    public function portal(string $html): string
    {
        $this->portals[] = $html;

        return '';
    }

    /** The HTML of every portal, once the body rendered. */
    public function portals(): string
    {
        return implode('', $this->portals);
    }

    public function toScript(): string
    {
        if ($this->components === []) {
            return '';
        }
        $components = array_map(
            // objects, not arrays: an empty map or a value like "0" would become a JSON list
            static fn (array $instances): object => (object) array_map(
                static fn (array $entry): object => (object) [
                    ...$entry,
                    'props' => (object) $entry['props'],
                    ...isset($entry['items'])
                        ? ['items' => (object) array_map(static fn (array $args): object => (object) $args, $entry['items'])]
                        : [],
                ],
                $instances,
            ),
            $this->components,
        );
        // JSON_HEX_TAG: `<` and `>` escaped, so no prop can close the script element
        $json = json_encode(['components' => $components], JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);

        return '<script type="application/json" data-vanilla-primitives>' . $json . '</script>';
    }

    /**
     * The paint step of the page: the runtime and the snippet of every component it renders, inlined.
     * A component without a paint function has no snippet and adds nothing.
     *
     * @param string $dir The folder of the snippets, `node_modules/vanilla-primitives/dist/paint`.
     */
    public function paintScript(string $dir): string
    {
        $snippets = [];
        foreach ($this->components as $component => $instances) {
            // inside a <template> only: cloned and mounted later, never painted
            $painted = array_filter($instances, static fn (array $entry): bool => !($entry['stencil'] ?? false));
            if ($painted !== [] && is_file("$dir/$component.js")) {
                $snippets[] = file_get_contents("$dir/$component.js");
            }
        }
        if ($snippets === []) {
            return '';
        }
        $code = implode("\n", [file_get_contents("$dir/runtime.js"), ...$snippets]);

        return '<script>' . str_replace('</script', '<\/script', $code) . '</script>';
    }
}
