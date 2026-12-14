<?php

declare(strict_types=1);

namespace Croquis\Example;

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

        return '<script type="application/json" data-croquis>' . $json . '</script>';
    }

    /**
     * The paint script of the page, inlined: the runtime, the chunks its components share, each
     * once, and the paint function of every component it renders, joined from the fragments the
     * package builds, as `composePaint()` of `@croquis/ui/ssr` does.
     *
     * @param string ...$files The path of `node_modules/@croquis/ui/dist/paint/fragments.json`, and of the
     *   fragments of your own components.
     */
    public function paintScript(string ...$files): string
    {
        // the package's fragments and those of your own components, built by buildPaintFragments()
        $sets = array_map(
            static fn (string $file): array => json_decode((string) file_get_contents($file), true, flags: JSON_THROW_ON_ERROR),
            $files,
        );
        // a component takes its paint function from the last set that has one
        $used = [];
        foreach ($this->components as $component => $instances) {
            // inside a <template> only: cloned and mounted later, never painted
            $painted = array_filter($instances, static fn (array $entry): bool => !($entry['stencil'] ?? false));
            for ($set = count($sets) - 1; $painted !== [] && $set >= 0; $set--) {
                if (isset($sets[$set]['components'][$component])) {
                    $used[$set][$component] = $sets[$set]['components'][$component];
                    break;
                }
            }
        }
        $owner = array_key_first(array_filter($sets, static fn (array $set): bool => isset($set['runtime'])));
        if ($used === [] || $owner === null) {
            return '';
        }

        // one scope per set, each chunk once and after the chunks it needs; the paint functions gather in p
        $scope = static function (int $index) use ($sets, $used, $owner): array {
            $set = $sets[$index];
            $seen = [];
            $chunks = [];
            $add = static function (int $id) use (&$add, &$seen, &$chunks, $set): void {
                if (isset($seen[$id])) {
                    return;
                }
                $seen[$id] = true;
                foreach ($set['chunks'][(string) $id]['deps'] as $dep) {
                    $add($dep);
                }
                $chunks[] = $set['chunks'][(string) $id]['code'];
            };
            if ($index === $owner) {
                $add($set['runtime']['chunk']);
            }
            $paints = [];
            $own = $used[$index] ?? [];
            ksort($own);
            foreach ($own as $name => $fragment) {
                foreach ($fragment['deps'] as $dep) {
                    $add($dep);
                }
                $paints[] = $name . ':' . $fragment['code'];
            }

            return [implode('', $chunks), implode(',', $paints)];
        };
        [$chunks, $paints] = $scope($owner);
        $code = '(()=>{"use strict";let m=[];' . $chunks . 'let p={' . $paints . '};';
        foreach (array_keys($used) as $index) {
            if ($index !== $owner) {
                [$chunks, $paints] = $scope($index);
                $code .= '(m=>{' . $chunks . 'Object.assign(p,{' . $paints . '})})([]);';
            }
        }
        $code .= sprintf('m[%d].%s(p)})()', $sets[$owner]['runtime']['chunk'], $sets[$owner]['runtime']['start']);

        return '<script>' . str_replace('</script', '<\/script', $code) . '</script>';
    }
}
