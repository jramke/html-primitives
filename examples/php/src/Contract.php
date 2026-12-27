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
     * Throws for a part the component does not have: a typo would render a marker the browser never
     * looks for. A component that is not in the contract, such as one of your own, takes any name.
     *
     * @param list<string> $extraParts Names for elements of your own in the instance.
     */
    public function assertPart(string $component, string $part, array $extraParts = []): void
    {
        $parts = $this->components[$component]['parts'] ?? null;
        if ($parts !== null && !isset($parts[$part]) && !in_array($part, $extraParts, true)) {
            throw new \InvalidArgumentException(sprintf('%s has no part "%s". It has: %s.', $component, $part, implode(', ', array_keys($parts))));
        }
    }

    /**
     * @param array<string, mixed> $props The props of the component.
     * @param array<string, mixed> $args The value of the item and its other arguments: `disabled`, …
     * @return array<string, string> A bare attribute is `''`.
     */
    public function firstState(string $component, string $part, array $props, array $args = []): array
    {
        // what the state machine takes for a prop nobody passes
        $props += $this->components[$component]['defaults'] ?? [];
        $attributes = [];
        foreach ($this->components[$component]['parts'][$part]['firstState'] ?? [] as $name => $attribute) {
            // several values, each with its conditions
            foreach ($attribute['oneOf'] ?? [] as ['value' => $value, 'when' => $when]) {
                if (self::isOn($when, $props, $args)) {
                    $attributes[$name] = $value;
                    continue 2;
                }
            }
            if (isset($attribute['oneOf'], $attribute['off'])) {
                $attributes[$name] = $attribute['off'];
            }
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
        if (isset($condition['any']) || isset($condition['all'])) {
            return self::isOn($condition, $props, $args);
        }

        // `open` is the prop `open`, or `defaultOpen` where that is not passed
        $prop = static fn (string $name): mixed => array_key_exists($name, $props) ? $props[$name] : $props['default' . ucfirst($name)] ?? null;
        $isFilled = static fn (mixed $value): bool => !in_array($value, [null, false, '', []], true);

        foreach (['above', 'atLeast', 'below', 'atMost'] as $operator) {
            if (!isset($condition[$operator])) {
                continue;
            }
            $length = static fn (mixed $value): int => is_array($value) ? count($value) : mb_strlen((string) $value);
            $left = isset($condition['length'])
                ? $length($prop($condition['length']))
                : (isset($condition['prop']) ? $prop($condition['prop']) : $args[$condition['item']] ?? null);
            // the name of a prop, or a number
            $right = is_string($condition[$operator]) ? $prop($condition[$operator]) : $condition[$operator];

            return is_numeric($left) && is_numeric($right) && match ($operator) {
                'above' => $left > $right,
                'atLeast' => $left >= $right,
                'below' => $left < $right,
                'atMost' => $left <= $right,
            };
        }

        if (isset($condition['valueIn'])) {
            $holds = isset($args['value'])
                && in_array((string) $args['value'], array_map(strval(...), (array) $prop($condition['valueIn'])), true);
        } else {
            // an item that does not say takes the prop, if the condition names one
            $value = $args[$condition['item'] ?? ''] ?? (isset($condition['prop']) ? $prop($condition['prop']) : null);
            $holds = isset($condition['is']) ? $value === $condition['is'] : $isFilled($value);
        }

        return $holds !== ($condition['not'] ?? false);
    }
}
