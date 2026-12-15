import * as zag from '@zag-js/file-upload';
import { isValidFileType } from '@zag-js/file-utils';
import { mergeProps, type Attrs } from '@zag-js/vanilla';
import { repeat } from '../../core/repeat';
import { Template } from '../../core/template';
import { defineComponent } from '../../core/zag-component';

type ItemArgs = { file: File; type: zag.ItemType; errors: string[] };

/**
 * The value of a file in the markup: the `data-value` of its item, to go from an item back to
 * its `File`: `api.acceptedFiles.find(file => fileValue(file) === value)`.
 *
 * @param file - The file.
 */
export function fileValue(file: File): string {
    return `${file.name}-${file.size}`;
}

// the parts of a file: rendered from its `File` by #renderItems(), not from the markup
const FILE_PARTS = new Set([
    'item',
    'itemName',
    'itemSizeText',
    'itemPreview',
    'itemPreviewImage',
    'itemDeleteTrigger',
]);

// `*`, `.*` and no pattern match every file, Zag's isValidFileType() takes `.*` for an extension
function matchesFileType(pattern: string | undefined, file: File): boolean {
    if (!pattern || pattern === '.*' || pattern === '*') return true;
    return isValidFileType(file, pattern)[0];
}

function fileExtension(name: string): string {
    const dot = name.lastIndexOf('.');
    return dot === -1 ? '' : name.slice(dot + 1).toUpperCase();
}

/**
 * A FileUpload. The files are client state, a list in each item group, see `repeat()`: the
 * accepted files in a group of `data-type="accepted"`, the rejected ones in one of
 * `data-type="rejected"`, each cloned from the `<template>` of the `item` part in its group. A
 * file keeps its element while it stays. Of the item previews of a template, the first whose
 * `data-match` (`image/*`, `.pdf`) fits the file stays. An `emptyState` part in a group shows
 * while it has no item.
 */
export class FileUpload extends defineComponent('fileUpload', zag, {
    control: 'hiddenInput',
    keys: { itemGroup: ['type'] },
}) {
    #previewCleanups = new Map<Element, () => void>();

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (FILE_PARTS.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        const props = super.getPartProps(part, args, el);
        if (!props || (part !== 'dropzone' && part !== 'trigger')) return props;
        // these take the focus, the hidden input is hidden from assistive technology too
        return mergeProps(props, { 'aria-describedby': this.field?.attrs?.['aria-describedby'] });
    }

    render(): void {
        super.render();
        const { acceptedFiles, rejectedFiles } = this.api;
        for (const group of this.hydrator.queryAll('itemGroup')) {
            const type = (group.dataset.type as zag.ItemType | undefined) ?? 'accepted';
            const files =
                type === 'rejected'
                    ? rejectedFiles.map(({ file, errors }) => ({ file, errors }))
                    : acceptedFiles.map(file => ({ file, errors: [] as string[] }));
            // a list, see repeat(): a file keeps its element while it stays, by its value
            repeat(
                group,
                files.map(({ file, errors }) => ({
                    part: 'item',
                    value: fileValue(file),
                    args: { file, type, errors },
                })),
                {
                    componentName: this.hydrator.componentName,
                    id: this.hydrator.id,
                    clone: (template, entry) => new Template(template, { value: entry.value }).root,
                    placed: (item, entry) => this.#renderItem(item, entry.args as ItemArgs),
                }
            );
            const empty = this.hydrator.query('emptyState', group);
            if (empty) empty.hidden = this.hydrator.queryAll('item', group).length > 0;
        }
    }

    #renderItem(item: HTMLElement, { file, type, errors }: ItemArgs) {
        const args = { file, type };
        const spread = (part: string, props: Attrs) => {
            for (const el of this.hydrator.queryAll(part, item)) this.spreadProps(el, props);
        };
        this.spreadProps(item, this.api.getItemProps(args));
        spread('itemName', this.api.getItemNameProps(args));
        spread('itemSizeText', this.api.getItemSizeTextProps(args));
        spread('itemDeleteTrigger', this.api.getItemDeleteTriggerProps(args));
        for (const el of this.hydrator.queryAll('itemName', item)) el.textContent = file.name;
        for (const el of this.hydrator.queryAll('itemSizeText', item)) {
            el.textContent = this.api.getFileSize(file);
        }
        for (const el of this.hydrator.queryAll('itemError', item)) {
            el.hidden = errors.length === 0;
            el.textContent = errors.join(', ');
        }
        if (!this.#previewCleanups.has(item)) this.#renderPreview(item, args);
    }

    #renderPreview(item: HTMLElement, args: { file: File; type: zag.ItemType }) {
        const previews = this.hydrator.queryAll('itemPreview', item);
        if (previews.length === 0) return;
        const match =
            previews.find(el => matchesFileType(el.dataset.match, args.file)) ?? previews.at(-1)!;
        // the variants are alternatives and the match is final for a file
        for (const el of previews) if (el !== match) el.remove();

        this.spreadProps(match, this.api.getItemPreviewProps(args));
        const fallback = this.hydrator.query('itemPreviewFallback', match);
        if (fallback) fallback.textContent = fileExtension(args.file.name);

        const image = this.hydrator.query<HTMLImageElement>('itemPreviewImage', match);
        if (!image || !args.file.type.startsWith('image/')) return;
        const cleanup = this.api.createFileUrl(args.file, url => {
            this.spreadProps(image, this.api.getItemPreviewImageProps({ ...args, url }));
        });
        this.#previewCleanups.set(item, cleanup);
    }

    destroy(): void {
        this.#previewCleanups.forEach(cleanup => cleanup());
        this.#previewCleanups.clear();
        super.destroy();
    }
}
