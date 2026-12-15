<?php

declare(strict_types=1);

namespace HtmlPrimitives\Example;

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

        return '<script type="application/json" data-html-primitives>' . $json . '</script>';
    }
}
