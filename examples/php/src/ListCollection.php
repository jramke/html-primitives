<?php

declare(strict_types=1);

namespace VanillaPrimitives\Example;

/**
 * Zag's ListCollection, read from the wire shape a Select or Combobox gets as its `collection`
 * prop: `{ items, itemToValueKey, itemToStringKey, isItemDisabledKey, groupByKey, groupSort }`.
 * It mirrors what a template needs to render the items as the component will, held against
 * tests/fixtures/list-collection.json like the TypeScript side.
 */
final class ListCollection
{
    /**
     * The items by group, as `ListCollection.group()`: `[[group, items], …]` in the order of
     * `groupSort`, or of their first item. One group `''` when the items are not grouped.
     *
     * @param array<string, mixed> $wire
     * @return list<array{0: string, 1: list<mixed>}>
     */
    public static function group(array $wire): array
    {
        $key = $wire['groupByKey'] ?? null;
        if ($key === null) {
            return [['', array_values($wire['items'])]];
        }

        $groups = [];
        foreach ($wire['items'] as $item) {
            // a prefix, so a numeric group stays a string key
            $groups['g' . self::string(self::path($item, $key))][] = $item;
        }
        $entries = [];
        foreach ($groups as $group => $items) {
            $entries[] = [substr((string) $group, 1), $items];
        }

        $sort = $wire['groupSort'] ?? null;
        if (is_array($sort)) {
            $rank = static fn (string $group): int => ($index = array_search($group, $sort, true)) === false ? PHP_INT_MAX : $index;
            usort($entries, static fn (array $a, array $b): int => $rank($a[0]) <=> $rank($b[0]));
        } elseif ($sort === 'asc' || $sort === 'desc') {
            // localeCompare, as in the browser
            $collator = class_exists(\Collator::class) ? new \Collator('en') : null;
            $compare = static fn (string $a, string $b): int => $collator?->compare($a, $b) ?: strcasecmp($a, $b);
            usort($entries, static fn (array $a, array $b): int => $sort === 'asc' ? $compare($a[0], $b[0]) : $compare($b[0], $a[0]));
        }

        return $entries;
    }

    /** The value of an item, `value` by default. */
    public static function value(array $wire, mixed $item): string
    {
        return self::string(self::path($item, $wire['itemToValueKey'] ?? 'value'));
    }

    private static function path(mixed $item, string $path): mixed
    {
        foreach (explode('.', $path) as $key) {
            $item = is_array($item) ? ($item[$key] ?? null) : null;
        }

        return $item;
    }

    private static function string(mixed $value): string
    {
        return $value === null ? '' : (is_bool($value) ? ($value ? 'true' : 'false') : (string) $value);
    }
}
