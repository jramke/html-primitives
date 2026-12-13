<?php

declare(strict_types=1);

namespace VanillaPrimitives\Example;

use Twig\Extension\AbstractExtension;
use Twig\TwigFilter;
use Twig\TwigFunction;

/**
 * - `component(name, props, options)` registers an instance and returns its parts.
 * - `collection_group(collection)` groups the items of a Select or Combobox as Zag will.
 * - `{% apply portal %}…{% endapply %}` moves markup to the end of the body, `portals()` writes it.
 * - `hydration_data()` and `paint_script()` write the head, once the body rendered.
 */
final class TwigExtension extends AbstractExtension
{
    public function __construct(
        private readonly Collector $collector,
        private readonly string $paintDir,
    ) {}

    public function getFunctions(): array
    {
        return [
            new TwigFunction('component', $this->component(...)),
            new TwigFunction('collection_group', ListCollection::group(...)),
            new TwigFunction('hydration_data', $this->collector->toScript(...), ['is_safe' => ['html']]),
            new TwigFunction('portals', $this->collector->portals(...), ['is_safe' => ['html']]),
            new TwigFunction('paint_script', fn (): string => $this->collector->paintScript($this->paintDir), [
                'is_safe' => ['html'],
            ]),
        ];
    }

    public function getFilters(): array
    {
        return [new TwigFilter('portal', $this->collector->portal(...), ['is_safe' => ['html']])];
    }

    /**
     * @param array<string, mixed> $props
     * @param array{autoMount?: bool, stencil?: bool} $options
     */
    public function component(string $name, array $props = [], array $options = []): Component
    {
        return new Component($this->collector, $name, $this->collector->add($name, $props, $options));
    }
}
