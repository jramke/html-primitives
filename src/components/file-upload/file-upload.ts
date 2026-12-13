import * as zag from '@zag-js/file-upload';
import { isValidFileType } from '@zag-js/file-utils';
import type { Attrs } from '@zag-js/vanilla';
import { Template } from '../../core/template';
import { defineComponent } from '../../core/zag-component';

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
 * A FileUpload. The files are client state: every accepted file is a clone of the `itemTemplate`
 * in an item group of `data-type="accepted"`, every rejected one of the `rejectedItemTemplate` (or
 * the `itemTemplate`) in one of `data-type="rejected"`. Of the item previews of a template, the
 * first whose `data-match` (`image/*`, `.pdf`) fits the file stays. An `emptyState` part in a
 * group shows while it has no item.
 */
export class FileUpload extends defineComponent('fileUpload', zag, {
    keys: { itemGroup: ['type'] },
}) {
    #previewCleanups = new Map<Element, () => void>();
    #files: [File[], zag.FileRejection[]] | undefined;

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (FILE_PARTS.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    render(): void {
        super.render();
        const { acceptedFiles, rejectedFiles } = this.api;
        // the files of the machine are new arrays when they change
        const changed = this.#files?.[0] !== acceptedFiles || this.#files?.[1] !== rejectedFiles;
        this.#files = [acceptedFiles, rejectedFiles];

        for (const group of this.hydrator.queryAll('itemGroup')) {
            const type = (group.dataset.type as zag.ItemType | undefined) ?? 'accepted';
            if (changed) {
                const entries =
                    type === 'rejected'
                        ? rejectedFiles.map(({ file, errors }) => ({ file, errors }))
                        : acceptedFiles.map(file => ({ file, errors: [] }));
                this.#renderItems(group, type, entries);
            }
            const empty = this.hydrator.query('emptyState', group);
            if (empty) empty.hidden = this.hydrator.queryAll('item', group).length > 0;
        }
    }

    #renderItems(
        group: HTMLElement,
        type: zag.ItemType,
        entries: Array<{ file: File; errors: string[] }>
    ) {
        for (const el of this.hydrator.queryAll('item', group)) {
            this.#previewCleanups.get(el)?.();
            this.#previewCleanups.delete(el);
            el.remove();
        }
        const template =
            (type === 'rejected' &&
                this.hydrator.query<HTMLTemplateElement>('rejectedItemTemplate')) ||
            this.hydrator.query<HTMLTemplateElement>('itemTemplate');
        if (!template) return;

        for (const { file, errors } of entries) {
            const clone = new Template(template, { value: fileValue(file) });
            const item = this.hydrator.query('item', clone);
            if (!item) continue;
            const args = { file, type };
            const spread = (part: string, props: Attrs) => {
                for (const el of this.hydrator.queryAll(part, clone)) this.spreadProps(el, props);
            };
            spread('item', this.api.getItemProps(args));
            spread('itemName', this.api.getItemNameProps(args));
            spread('itemSizeText', this.api.getItemSizeTextProps(args));
            spread('itemDeleteTrigger', this.api.getItemDeleteTriggerProps(args));
            for (const el of this.hydrator.queryAll('itemName', clone)) el.textContent = file.name;
            for (const el of this.hydrator.queryAll('itemSizeText', clone)) {
                el.textContent = this.api.getFileSize(file);
            }
            for (const el of this.hydrator.queryAll('itemError', clone)) {
                el.hidden = errors.length === 0;
                el.textContent = errors.join(', ');
            }
            this.#renderPreview(clone, item, args);
            group.append(clone);
        }
    }

    #renderPreview(clone: Template, item: HTMLElement, args: { file: File; type: zag.ItemType }) {
        const previews = this.hydrator.queryAll('itemPreview', clone);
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
