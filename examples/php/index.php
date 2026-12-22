<?php

declare(strict_types=1);

use Twig\Environment;
use Twig\Loader\FilesystemLoader;
use HtmlPrimitives\Example\Collector;
use HtmlPrimitives\Example\Contract;
use HtmlPrimitives\Example\TwigExtension;

require __DIR__ . '/vendor/autoload.php';

$twig = new Environment(new FilesystemLoader(__DIR__ . '/templates'), ['strict_variables' => true]);
$twig->addExtension(new TwigExtension(new Collector(), Contract::fromFile(__DIR__ . '/node_modules/html-primitives/dist/contract.json')));

// The body renders first, so the collector is complete when the layout writes the head.
$body = $twig->render('page.twig');
echo $twig->render('layout.twig', ['body' => $body]);
