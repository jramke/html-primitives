<?php

// ListCollection::group() against the vectors the TypeScript tests read: php tests/list-collection.php

declare(strict_types=1);

use VanillaPrimitives\Example\ListCollection;

require __DIR__ . '/../vendor/autoload.php';

$vectors = json_decode(file_get_contents(__DIR__ . '/../../../tests/fixtures/list-collection.json'), true);
$failed = 0;
foreach ($vectors as $vector) {
    $groups = array_map(
        static fn (array $entry): array => [$entry[0], array_map(static fn ($item) => ListCollection::value($vector['wire'], $item), $entry[1])],
        ListCollection::group($vector['wire']),
    );
    if ($groups !== $vector['expected']['groups']) {
        $failed++;
        echo "FAIL {$vector['name']}: " . json_encode($groups) . ' !== ' . json_encode($vector['expected']['groups']) . "\n";
    }
}
echo $failed ? "$failed failed\n" : count($vectors) . " vectors pass\n";
exit($failed ? 1 : 0);
