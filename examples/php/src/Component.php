<?php

declare(strict_types=1);

namespace HtmlPrimitives\Example;

use Twig\Markup;

/**
 * One instance in a template: `{{ tabs.trigger({ value: 'a' }) }}` writes the attributes of a part,
 * the marker `data-tabs-trigger="<id>"`, its key and its first state, such as `aria-selected="true"`.
 *
 * - `value`, or the `value` of an `item`, becomes `data-value`; the other arguments of a part with a
 *   value are its item's, sent with the hydration data: `{ value: 'b', disabled: true }`.
 * - The arguments of a part without a value are its keys: `{ orientation: 'horizontal' }` becomes
 *   `data-orientation="horizontal"`.
 * - `template('item', { type: 'error' })` marks a `<template>` as the pattern of a part in a list,
 *   for the entries whose arguments match `when`.
 */
final class Component
{
    public function __construct(
        private readonly Collector $collector,
        private readonly Contract $contract,
        public readonly string $name,
        public readonly string $id,
        /** @var array<string, mixed> */
        private readonly array $props = [],
        /** @var list<string> Names for elements of your own, besides the parts of the component. */
        private readonly array $extraParts = [],
    ) {}

    /** @param array<string, mixed> $when */
    public function template(string $part, array $when = []): Markup
    {
        $this->contract->assertPart($this->name, $part, $this->extraParts);
        $attributes = ['data-' . self::kebab($this->name) . '-template' => $this->id, 'data-template-part' => $part];
        foreach ($when as $key => $value) {
            $attributes['data-when-' . self::kebab((string) $key)] = is_bool($value) ? ($value ? 'true' : 'false') : (string) $value;
        }

        return self::html($attributes);
    }

    /** @param array{0?: array<string, mixed>} $arguments */
    public function __call(string $part, array $arguments): Markup
    {
        $this->contract->assertPart($this->name, $part, $this->extraParts);
        $args = $arguments[0] ?? [];
        $attributes = [
            'data-' . self::kebab($this->name) . '-' . self::kebab($part) => $this->id,
            ...$this->contract->firstState($this->name, $part, $this->props, $args),
        ];

        $value = $args['value'] ?? $args['item']['value'] ?? null;
        unset($args['value'], $args['item']);
        if ($value !== null) {
            $attributes['data-value'] = (string) $value;
            if ($args !== []) {
                $this->collector->addItem($this->name, $this->id, (string) $value, $args);
            }
        } else {
            foreach ($args as $key => $arg) {
                $attributes['data-' . self::kebab((string) $key)] = is_bool($arg) ? ($arg ? 'true' : 'false') : (string) $arg;
            }
        }

        return self::html($attributes);
    }

    /** @param array<string, string> $attributes */
    private static function html(array $attributes): Markup
    {
        $html = '';
        foreach ($attributes as $name => $attribute) {
            $html .= sprintf(' %s="%s"', $name, htmlspecialchars($attribute, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'));
        }

        return new Markup(ltrim($html), 'UTF-8');
    }

    private static function kebab(string $name): string
    {
        return strtolower((string) preg_replace('/([a-z0-9])([A-Z])/', '$1-$2', $name));
    }
}
