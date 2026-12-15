import { expect, it, vi } from 'vitest';
import { startMeasuring } from '../src/measure/page';

// a file of its own: where a component mounted, the page observer reads the block first
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

it('measures before each frame while the page parses, then no more', async () => {
    const status = () => document.querySelector('[data-avatar-root]')!.getAttribute('data-status');
    const avatar = '<div data-avatar-root="x"><img data-avatar-image="x"></div>';
    const state = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>{"components":{"avatar":{"x":{"props":{"id":"x"}}}}}</script>';
    startMeasuring();
    await frame();
    // the parser reached it after the first frame
    document.body.innerHTML = avatar;
    await frame();
    expect(status()).toBe('error');

    state.mockReturnValue('interactive');
    await frame();
    document.body.innerHTML = avatar;
    await frame();
    expect(status()).toBeNull();
});
