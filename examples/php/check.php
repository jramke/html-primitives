<?php

declare(strict_types=1);

// Holds src/Contract.php against what Zag renders, `html-primitives/contract-cases.json`: `php check.php`,
// after `pnpm build` in the root. The same few lines test the code of any other language.

use HtmlPrimitives\Example\Contract;

require __DIR__ . '/src/Contract.php';

$dist = dirname(__DIR__, 2) . '/dist';
$read = static fn (string $file): array => json_decode((string) file_get_contents("$dist/$file"), true, flags: JSON_THROW_ON_ERROR);
['components' => $components, 'firstState' => ['off' => $off]] = $read('contract.json');
$contract = new Contract($components);

$checked = 0;
$failed = 0;
foreach ($read('contract-cases.json')['cases'] as ['component' => $component, 'props' => $props, 'parts' => $parts]) {
    foreach ($parts as ['part' => $part, 'args' => $args, 'attributes' => $expected]) {
        // the attributes without conditions are not the contract's to write
        $known = array_filter($components[$component]['parts'][$part]['firstState'], static fn (array $attribute): bool => isset($attribute['when']) || isset($attribute['oneOf']));
        $expected = array_filter(
            array_intersect_key($expected, $known),
            // Zag writes "closed" for some instances and nothing for others: both say off
            static fn (string $value, string $name): bool => isset($known[$name]['off']) || isset($known[$name]['oneOf']) || $value === ($known[$name]['value'] ?? '') || !in_array($value, $off, true),
            ARRAY_FILTER_USE_BOTH,
        );
        $actual = $contract->firstState($component, $part, $props, $args);
        ksort($expected);
        ksort($actual);
        $checked++;
        if ($actual === $expected) {
            continue;
        }
        $failed++;
        fwrite(STDERR, "$component.$part " . json_encode(compact('props', 'args', 'expected', 'actual')) . "\n");
    }
}

echo "$checked parts checked, $failed failed\n";
exit($checked === 0 || $failed > 0 ? 1 : 0);
