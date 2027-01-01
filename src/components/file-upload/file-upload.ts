import * as zag from '@zag-js/file-upload';
import { isValidFileType } from '@zag-js/file-utils';
import { mergeProps } from '@zag-js/vanilla';
import { translation } from '../../core/translations';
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

const fileText = translation((file: File) => ({ fileName: file.name }));

// the parts of a file: rendered from its `File` by #renderItems(), not from the markup
const FILE_PARTS = new Set([
    'item',
    'itemName',
    'itemSizeText',
    'itemPreview',
    'itemPreviewImage',
    'itemDeleteTrigger',
    'itemError',
    'itemPreviewFallback',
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
export class FileUpload extends defineComponent(
    'fileUpload',
    {
        ...zag,
        anatomy: zag.anatomy.extendWith('emptyState', 'itemError', 'itemPreviewFallback'),
    },
    {
        control: 'hiddenInput',
        keys: { itemGroup: ['type'] },
        translations: {
            itemPreview: fileText,
            deleteFile: fileText,
            fileDeleted: fileText,
            filesAdded: translation(
                (files: File[]) => ({
                    count: files.length,
                    fileNames: files.map(file => file.name).join(', '),
                }),
                files => files.length
            ),
        },
    }
) {
    static templates = ['item'];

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
        for (const group of this.parts('itemGroup')) {
            const type = (group.dataset.type as zag.ItemType | undefined) ?? 'accepted';
            const files =
                type === 'rejected'
                    ? rejectedFiles.map(({ file, errors }) => ({ file, errors }))
                    : acceptedFiles.map(file => ({ file, errors: [] as string[] }));
            // a file keeps its element while it stays, by its value
            this.renderList(
                group,
                files.map(({ file, errors }) => ({
                    part: 'item',
                    value: fileValue(file),
                    args: { file, type, errors },
                })),
                (item, entry) => this.#renderItem(item, entry.args as ItemArgs)
            );
            const empty = this.optionalPart('emptyState', group);
            if (empty) empty.hidden = this.parts('item', group).length > 0;
        }
    }

    #renderItem(item: HTMLElement, { file, type, errors }: ItemArgs) {
        const args = { file, type };
        this.renderPart('item', args, item);
        for (const el of this.parts('itemDeleteTrigger', item)) {
            this.renderPart('itemDeleteTrigger', args, el);
        }
        for (const el of this.parts('itemName', item)) {
            this.renderPart('itemName', args, el, { text: file.name });
        }
        for (const el of this.parts('itemSizeText', item)) {
            this.renderPart('itemSizeText', args, el, { text: this.api.getFileSize(file) });
        }
        for (const el of this.parts('itemError', item)) {
            this.renderPart('itemError', { ...args, errors }, el, {
                props: { hidden: errors.length === 0 },
                text: errors.join(', '),
            });
        }
        if (!this.#previewCleanups.has(item)) this.#renderPreview(item, args);
    }

    #renderPreview(item: HTMLElement, args: { file: File; type: zag.ItemType }) {
        const previews = this.parts('itemPreview', item);
        if (previews.length === 0) return;
        const match =
            previews.find(el => matchesFileType(el.dataset.match, args.file)) ?? previews.at(-1)!;
        // the variants are alternatives and the match is final for a file
        for (const el of previews) if (el !== match) el.remove();

        this.renderPart('itemPreview', args, match);
        const fallback = this.optionalPart('itemPreviewFallback', match);
        if (fallback) {
            this.renderPart('itemPreviewFallback', args, fallback, {
                text: fileExtension(args.file.name),
            });
        }

        const image = this.optionalPart<HTMLImageElement>('itemPreviewImage', match);
        if (!image || !args.file.type.startsWith('image/')) return;
        const cleanup = this.api.createFileUrl(args.file, url => {
            this.renderPart('itemPreviewImage', { ...args, url }, image);
        });
        this.#previewCleanups.set(item, cleanup);
    }

    destroy(): void {
        this.#previewCleanups.forEach(cleanup => cleanup());
        this.#previewCleanups.clear();
        super.destroy();
    }
}
