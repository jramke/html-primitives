import { afterEach, describe, expect, it, vi } from 'vitest';
import { destroyWithin, getInstance, mount, mountAll } from '../src';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector } from '../src/ssr';
import { resetPage } from './helpers';

afterEach(resetPage);

const tick = async () => {
    // the observer, then the task that destroys
    await new Promise(resolve => setTimeout(resolve));
    await new Promise(resolve => setTimeout(resolve));
};

const bar = '<div data-bar-root="one"><button data-bar-close="one"></button></div>';

function renderBar() {
    const collector = createCollector();
    collector.add('bar', { props: { id: 'one' } });
    document.body.innerHTML = collector.toScript() + bar;
}

/** Mounts the bar with plain code and returns the signals of its runs. */
function startBar() {
    const signals: AbortSignal[] = [];
    mountAll('bar', ({ signal }) => {
        signals.push(signal);
    });
    return signals;
}

describe('the signal of a callback without an instance', () => {
    it('aborts when the markup leaves, and the callback runs again when it comes back', async () => {
        renderBar();
        const signals = startBar();
        expect(signals.map(signal => signal.aborted)).toEqual([false]);

        document.body.innerHTML = '';
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([true]);

        document.body.innerHTML = bar;
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([true, false]);
    });

    it('starts over when the same markup is swapped in at once', async () => {
        renderBar();
        const signals = startBar();
        document.body.innerHTML = bar;
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([true, false]);
    });

    it('goes on while a part is in the page, also one that arrived later', async () => {
        renderBar();
        const signals = startBar();
        const root = document.querySelector('[data-bar-root]')!;
        document.body.append(document.createElement('main'));
        document.querySelector('main')!.append(root);
        await tick();

        document.body.insertAdjacentHTML('beforeend', '<p data-bar-note="one"></p>');
        await tick();
        root.remove();
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([false]);

        document.querySelector('[data-bar-note]')!.remove();
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([true]);
    });

    it('ignores another component with the same id', async () => {
        renderBar();
        const signals = startBar();
        document.body.insertAdjacentHTML('beforeend', '<p data-foo-root="one"></p>');
        await tick();
        document.querySelector('[data-bar-root]')!.remove();
        await tick();
        expect(signals.map(signal => signal.aborted)).toEqual([true]);
    });

    it('aborts right away with destroyWithin()', () => {
        renderBar();
        const signals = startBar();
        destroyWithin(document.body);
        expect(signals.map(signal => signal.aborted)).toEqual([true]);
    });

    it('is not run a second time by mount() while it is in the page', () => {
        renderBar();
        const callback = vi.fn<() => void>();
        mount('bar', 'one', callback);
        mount('bar', 'one', callback);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(getInstance('bar', 'one')).toBeUndefined();
    });

    it.each(['on the first load', 'in markup that arrives later'])(
        'aborts when the callback throws %s, and the other instances start',
        async when => {
            const collector = createCollector();
            collector.add('bar', { props: { id: 'broken' } });
            collector.add('bar', { props: { id: 'one' } });
            collector.add('foo', { props: { id: 'one' } });
            const render = () => {
                document.body.innerHTML =
                    `${collector.toScript()}<div data-bar-root="broken"></div>` +
                    `${bar}<p data-foo-root="one"></p>`;
            };
            const errors: string[] = [];
            const onError = (event: ErrorEvent) => {
                errors.push(event.error.message);
                event.preventDefault();
            };
            window.addEventListener('error', onError);

            if (when === 'on the first load') render();
            const started: Record<string, AbortSignal> = {};
            mountAll('bar', ({ id, part, signal }) => {
                started[`bar ${id}`] = signal;
                part('close');
            });
            mountAll('foo', ({ id, signal }) => {
                started[`foo ${id}`] = signal;
            });
            if (when !== 'on the first load') render();
            await tick();
            window.removeEventListener('error', onError);

            const aborted = Object.entries(started).map(([name, { aborted: isAborted }]) => [
                name,
                isAborted,
            ]);
            expect(aborted).toEqual([
                ['bar broken', true],
                ['bar one', false],
                ['foo one', false],
            ]);
            expect(errors).toEqual([expect.stringContaining('data-bar-close="broken"')]);
        }
    );

    it('runs again after an error once more of its markup arrives, not for what it added itself', async () => {
        const onError = (event: ErrorEvent) => event.preventDefault();
        window.addEventListener('error', onError);
        renderBar();
        let runs = 0;
        let label: Element | undefined;
        mountAll('bar', ({ part }) => {
            // else this test never ends when it fails
            if (++runs > 5) return;
            part('root').insertAdjacentHTML('beforeend', '<i data-bar-row="one"></i>');
            label = part('label');
        });
        await tick();
        expect(runs).toBe(1);

        document.body.insertAdjacentHTML('beforeend', '<p data-bar-label="one"></p>');
        await tick();
        window.removeEventListener('error', onError);
        expect(runs).toBe(2);
        expect(label?.tagName).toBe('P');
    });

    it('hands the error of mount() to its caller', () => {
        renderBar();
        expect(() =>
            mount('bar', 'one', () => {
                throw new Error('no');
            })
        ).toThrow('no');
    });
});

describe('the signal of a callback that returns an instance', () => {
    function startTabs() {
        const collector = createCollector();
        const tabs = Tabs.ssr(collector, { id: 'one' });
        document.body.innerHTML = `${collector.toScript()}<div data-tabs-root="${tabs.id}"></div>`;
        let started!: AbortSignal;
        mountAll('tabs', ({ props, signal }) => {
            started = signal;
            return new Tabs(props).init();
        });
        return started;
    }

    it('aborts when its markup leaves', async () => {
        const signal = startTabs();
        expect(signal.aborted).toBe(false);
        document.body.innerHTML = '';
        await tick();
        expect(signal.aborted).toBe(true);
    });

    it('aborts when you destroy it', () => {
        const signal = startTabs();
        getInstance('tabs', 'one')!.destroy();
        expect(signal.aborted).toBe(true);
    });
});
