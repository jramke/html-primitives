<?php

declare(strict_types=1);

require __DIR__ . '/Collector.php';

$collector = new Collector();

$sections = ['work' => 'Things I made.', 'about' => 'Who I am.'];
$selected = 'about';
$tabs = $collector->add('tabs', 'sections', ['defaultValue' => $selected]);

$faq = [
    ['value' => 'what', 'title' => 'What is this?', 'body' => 'Zag machines on HTML rendered by PHP.'],
    ['value' => 'how', 'title' => 'How does it hydrate?', 'body' => 'One JSON block in the head.'],
    ['value' => 'soon', 'title' => 'Disabled item', 'body' => 'Not yet.', 'disabled' => true],
];
$open = ['what'];
$items = [];
foreach ($faq as $item) {
    if ($item['disabled'] ?? false) {
        $items[$item['value']] = ['disabled' => true];
    }
}
$accordion = $collector->add('accordion', 'faq', ['defaultValue' => $open], $items);

// The body renders first, so the collector is complete when the head writes its block.
ob_start();
?>
<h1>Rendered by PHP</h1>

<div data-tabs-root="<?= e($tabs) ?>">
    <div data-tabs-list="<?= e($tabs) ?>">
        <?php foreach ($sections as $value => $text): ?>
            <button data-tabs-trigger="<?= e($tabs) ?>" data-value="<?= e($value) ?>"><?= e(ucfirst($value)) ?></button>
        <?php endforeach ?>
    </div>
    <?php foreach ($sections as $value => $text): ?>
        <div data-tabs-content="<?= e($tabs) ?>" data-value="<?= e($value) ?>"><?= e($text) ?></div>
    <?php endforeach ?>
</div>

<div data-accordion-root="<?= e($accordion) ?>">
    <?php foreach ($faq as $item): ?>
        <div data-accordion-item="<?= e($accordion) ?>" data-value="<?= e($item['value']) ?>">
            <h3 data-accordion-item-header="<?= e($accordion) ?>">
                <button data-accordion-item-trigger="<?= e($accordion) ?>"><?= e($item['title']) ?></button>
            </h3>
            <div data-accordion-item-content="<?= e($accordion) ?>">
                <p><?= e($item['body']) ?></p>
            </div>
        </div>
    <?php endforeach ?>
</div>
<?php $body = ob_get_clean(); ?>
<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width" />
        <title>vanilla-primitives: PHP</title>
        <?= $collector->toScript() ?>
        <link rel="stylesheet" href="./dist/styles.css" />
        <!-- writes the initial state of each component from the data above, before it shows: only
             the snippets of the components on this page -->
        <?= $collector->paintScript(__DIR__ . '/dist/paint') ?>
        <script type="module" src="./dist/main.js"></script>
    </head>
    <body>
        <?= $body ?>
    </body>
</html>
