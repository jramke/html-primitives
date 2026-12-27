<?php

declare(strict_types=1);

namespace HtmlPrimitives\Example;

use Twig\Extension\AbstractExtension;
use Twig\TwigFunction;

/**
 * - `component(name, props, options)` registers an instance and returns its parts.
 * - `hydration_data()` writes the props of every instance, once the body rendered.
 */
final class TwigExtension extends AbstractExtension
{
    public function __construct(
        private readonly Collector $collector,
        private readonly Contract $contract,
    ) {}

    public function getFunctions(): array
    {
        return [
            new TwigFunction('component', $this->component(...)),
            new TwigFunction('hydration_data', $this->collector->toScript(...), ['is_safe' => ['html']]),
        ];
    }

    /**
     * @param array<string, mixed> $props
     * @param array{autoMount?: bool, stencil?: bool, extraParts?: list<string>} $options `extraParts` names elements of your own
     */
    public function component(string $name, array $props = [], array $options = []): Component
    {
        return new Component($this->collector, $this->contract, $name, $this->collector->add($name, $props, $options), $props, $options['extraParts'] ?? []);
    }
}
