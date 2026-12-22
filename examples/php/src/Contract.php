<?php

declare(strict_types=1);

namespace HtmlPrimitives\Example;

/**
 * Writes the first state of every component from `html-primitives/contract.json`: the attributes of a
 * part, such as `hidden` for the content of a closed Accordion item. No component needs code
 * of its own.
 */
final class Contract
{
    /** @param array<string, array<string, mixed>> $components */
    public function __construct(private readonly array $components) {}

    public static function fromFile(string $file): self
    {
        return new self(json_decode((string) file_get_contents($file), true, flags: JSON_THROW_ON_ERROR)['components']);
    }

    /**
     * @param array<string, mixed> $props The props of the component.
     * @param array<string, mixed> $args The value of the item and its other arguments: `disabled`, …
     * @return array<string, string> A bare attribute is `''`.
     */
    public function firstState(string $component, string $part, array $props, array $args = []): array
    {
        $attributes = [];
        foreach ($this->components[$component]['parts'][$part]['firstState'] ?? [] as $name => $attribute) {
            // without conditions the template writes it itself
            if (!isset($attribute['when'])) {
                continue;
            }
            $value = self::isOn($attribute['when'], $props, $args) ? $attribute['value'] ?? '' : $attribute['off'] ?? null;
            if ($value !== null) {
                $attributes[$name] = $value;
            }
        }

        return $attributes;
    }

    /** @param array{any?: list<array<string, mixed>>, all?: list<array<string, mixed>>} $when */
    private static function isOn(array $when, array $props, array $args): bool
    {
        $isAny = isset($when['any']);
        foreach ($when['any'] ?? $when['all'] as $condition) {
            // the first that holds decides `any`, the first that does not decides `all`
            if (self::holds($condition, $props, $args) === $isAny) {
                return $isAny;
            }
        }

        return !$isAny;
    }

    /** @param array<string, mixed> $condition */
    private static function holds(array $condition, array $props, array $args): bool
    {
        // `open` is the prop `open`, or `defaultOpen`
        $prop = static fn (string $name): mixed => $props[$name] ?? $props['default' . ucfirst($name)] ?? null;
        $isFilled = static fn (mixed $value): bool => !in_array($value, [null, false, '', []], true);

        $holds = match (true) {
            // an item that does not say takes the prop, if the condition names one
            isset($condition['item']) => $isFilled($args[$condition['item']] ?? (isset($condition['prop']) ? $prop($condition['prop']) : null)),
            isset($condition['prop']) => $isFilled($prop($condition['prop'])),
            isset($condition['valueIn']) => isset($args['value'])
                && in_array((string) $args['value'], array_map(strval(...), (array) $prop($condition['valueIn'])), true),
        };

        return $holds !== ($condition['not'] ?? false);
    }
}
