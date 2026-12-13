<?php

declare(strict_types=1);

/**
 * Collects the hydration data of one page while it renders, and writes it as the block the browser
 * reads. Create one per request.
 */
final class Collector
{
    /** @var array<string, array<string, object>> */
    private array $components = [];

    /**
     * Registers an instance.
     *
     * @param string $component The camelCase name, e.g. `toggleGroup`.
     * @param array<string, mixed> $props The props of the machine.
     * @param array<string, array<string, mixed>> $items The other getter arguments of the items, by value.
     */
    public function add(string $component, string $id, array $props = [], array $items = []): string
    {
        $entry = ['props' => (object) ['id' => $id, ...$props]];
        // objects, not arrays: a value like "0" would make PHP encode the items as a JSON list
        if ($items !== []) {
            $entry['items'] = (object) array_map(static fn (array $args): object => (object) $args, $items);
        }
        $this->components[$component][$id] = (object) $entry;

        return $id;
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
        foreach (array_keys($this->components) as $component) {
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

    /** The hydration data block, or '' when nothing was collected. Call it after the page rendered. */
    public function toScript(): string
    {
        if ($this->components === []) {
            return '';
        }
        // JSON_HEX_TAG: `<` and `>` as </>, so no prop can close the script element
        $json = json_encode(['components' => $this->components], JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);

        return '<script type="application/json" data-vanilla-primitives>' . $json . '</script>';
    }
}

/** Escapes a value for an HTML attribute or text. */
function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
