import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInstance, mountAll } from '../src';
import { Collapsible } from '../src/collapsible';
import { Popover } from '../src/popover';
import { Progress } from '../src/progress';
import { Slider } from '../src/slider';
import { createCollector } from '../src/ssr';
import { renderOnServer, resetPage } from './helpers';

afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const tick = () => new Promise(resolve => setTimeout(resolve));

describe('the value text', () => {
    it('of a Slider follows its value', async () => {
        renderOnServer(Slider, { id: 's', defaultValue: [20, 60] }, { valueText: [undefined] });
        mountAll('slider', ({ props }) => new Slider(props).init());
        const valueText = document.querySelector('[data-slider-value-text]')!;
        expect(valueText.textContent).toBe('20, 60');

        getInstance<Slider>('slider', 's')!.api.setValue([30, 60]);
        await tick();
        expect(valueText.textContent).toBe('30, 60');
    });

    it('of a Progress follows its value', async () => {
        renderOnServer(Progress, { id: 'p', defaultValue: 40 }, { valueText: [undefined] });
        mountAll('progress', ({ props }) => new Progress(props).init());
        const valueText = document.querySelector('[data-progress-value-text]')!;
        expect(valueText.textContent).toBe('40%');

        getInstance<Progress>('progress', 'p')!.api.setValue(60);
        await tick();
        expect(valueText.textContent).toBe('60%');
    });
});

it('a Popover title without a value of its own takes the one of its content', () => {
    const collector = createCollector();
    Popover.ssr(collector, { id: 'p' });
    document.body.innerHTML =
        collector.toScript() +
        '<div data-popover-content="p" data-value="b"><h2 data-popover-title="p">Title</h2></div>';
    mountAll('popover', ({ props }) => new Popover(props).init());
    expect(document.querySelector('[data-popover-title]')!.id).toBe('p:title:b');
});

it('a Collapsible open on load measures its content', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        height: 50,
        width: 100,
    } as DOMRect);
    renderOnServer(Collapsible, { id: 'c', defaultOpen: true }, { content: [undefined] });
    mountAll('collapsible', ({ props }) => new Collapsible(props).init());
    await tick();
    const content = document.querySelector<HTMLElement>('[data-collapsible-content]')!;
    expect(content.style.getPropertyValue('--height')).toBe('50px');
});
