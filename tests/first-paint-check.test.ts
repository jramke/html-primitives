import { afterEach, expect, it, vi } from 'vitest';
import { debug, mountAll } from '../src';
import { Tabs } from '../src/components/tabs/tabs';
import { paintPage, tabs } from '../src/paint';
import { resetPage } from './helpers';

afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const page = (defaultValue: string) => {
    document.head.innerHTML =
        '<script type="application/json" data-vanilla-primitives>' +
        `{"components":{"tabs":{"t":{"props":{"id":"t","defaultValue":"${defaultValue}"}}}}}</script>`;
    document.body.innerHTML = `
        <div data-tabs-root="t">
            <div data-tabs-list="t">
                <button data-tabs-trigger="t" data-value="a">A</button>
                <button data-tabs-trigger="t" data-value="b">B</button>
            </div>
            <div data-tabs-content="t" data-value="a">A</div>
            <div data-tabs-content="t" data-value="b">B</div>
        </div>`;
};

const mount = () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    debug();
    mountAll('tabs', ({ props }) => new Tabs(props).init());
    return warn;
};

it('warns in debug mode when mounting changes how a part looks', () => {
    page('a');
    const warn = mount();
    expect(warn).toHaveBeenCalledOnce();
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('tabs "t"');
    expect(message).toContain('[data-tabs-content] hidden: (none) → ""');
});

it('stays quiet when the paint step wrote the state the component renders', () => {
    page('a');
    paintPage({ tabs });
    expect(mount()).not.toHaveBeenCalled();
});
