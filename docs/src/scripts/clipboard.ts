import { mountAll } from 'vanilla-primitives';
import { Clipboard } from 'vanilla-primitives/clipboard';
import { TextMorph } from 'torph';

// Every Clipboard of the site. The `data-copy-label` text in its trigger morphs into its
// `data-copied` text and back with Torph. Not a part: Zag's Clipboard has a label part of its own.
mountAll('clipboard', ({ props, createHydrator }) => {
    const label = createHydrator()
        .query('trigger')
        ?.querySelector<HTMLElement>('[data-copy-label]');
    const idle = label?.textContent?.trim() ?? '';
    const morph = label ? new TextMorph({ element: label }) : undefined;
    morph?.update(idle);
    return new Clipboard({
        ...props,
        onStatusChange: ({ copied }) =>
            morph?.update(copied ? (label?.dataset.copied ?? idle) : idle),
    }).init();
});
