// What makes `mountAll()` and `mount()` follow the page: one MutationObserver destroys the instances
// whose markup left and, for `mountAll()`, mounts the components of markup that arrives. The elements
// each instance rendered onto are tracked, so a removal looks at what was removed, not at every
// instance of the page.
import { readHydrationDataBlocks } from './hydration';
import { destroyRecords, mountArrived } from './mount';
import { store, type Follower, type MountRecord } from './store';

/** @internal Remembers that `instance` rendered onto `el`. */
export function trackRenderedElement(el: Element, instance: Follower): void {
    const { renderers } = store();
    let instances = renderers.get(el);
    if (!instances) renderers.set(el, (instances = new Set()));
    instances.add(instance);
}

/** @internal */
export function untrackRenderedElement(el: Element, instance: Follower): void {
    store().renderers.get(el)?.delete(instance);
}

/**
 * @internal
 *
 * Without `root`: whether all `elements` have left the page. With `root`: whether the ones still in
 * the page are all inside `root`. False without any element to tell.
 */
export function areOnlyInside(elements: Set<Element>, root?: Node): boolean {
    for (const el of elements) {
        if (el.isConnected && !root?.contains(el)) return false;
    }
    return elements.size > 0;
}

/** @internal The mounted instances that rendered onto `elements` or anything inside them. */
export function instancesRenderedInside(elements: Iterable<Element>): Set<MountRecord> {
    const found = new Set<MountRecord>();
    const { renderers, records } = store();
    for (const element of elements) {
        for (const el of [element, ...element.querySelectorAll('*')]) {
            for (const instance of renderers.get(el) ?? []) {
                const record = records.get(instance);
                if (record) found.add(record);
            }
        }
    }
    return found;
}

let pageObserver: MutationObserver | undefined;

/**
 * @internal
 *
 * Starts watching the page, once per copy of this module. It watches the whole document, not the
 * body: some page swaps replace the body element.
 */
export function observePage(): void {
    pageObserver ??= new MutationObserver(records => {
        const removed = new Set<Element>();
        const added = new Set<Element>();
        for (const record of records) {
            record.removedNodes.forEach(node => node instanceof Element && removed.add(node));
            record.addedNodes.forEach(node => node instanceof Element && added.add(node));
        }

        // A node that was moved is removed and added in the same batch.
        const gone = [...removed].filter(el => !el.isConnected);
        if (gone.length > 0) destroyLater(gone);

        const arrived = [...added].filter(el => el.isConnected);
        if (arrived.length > 0) {
            readHydrationDataBlocks();
            mountArrived(arrived);
        }
    });
    pageObserver.observe(document.documentElement, { childList: true, subtree: true });
}

/**
 * Destroys the instances that left the page with `gone` a task later, when they are still gone: an
 * element that is detached and put back across an `await` keeps its instance and its state. The
 * hydration data stays, the markup can come back.
 */
function destroyLater(gone: Element[]) {
    const candidates = [...instancesRenderedInside(gone)].filter(({ instance }) =>
        instance.isRenderedOnlyInside()
    );
    if (candidates.length === 0) return;

    setTimeout(() => {
        destroyRecords(
            candidates.filter(({ instance }) => instance.isRenderedOnlyInside()),
            { forgetHydrationData: false }
        );
    });
}
