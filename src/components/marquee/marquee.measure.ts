import { repeatParts } from '../../core/repeat';
import { styles } from '../../measure/dom';
import type { Measure } from '../../measure/page';
import { contentCount, contentEntries } from './marquee.copies';

/** The copies that fill the root, with `autoFill`, and the time one round takes. */
export const measure: Measure = (parts, props) => {
    const root = parts.query('root');
    const content = parts.query('content');
    const viewport = parts.query('viewport');
    if (!root || !content || !viewport) return;
    const vertical = props.side === 'top' || props.side === 'bottom';
    const rootSize = vertical ? root.clientHeight : root.clientWidth;
    const contentSize = vertical ? content.clientHeight : content.clientWidth;
    if (rootSize === 0 || contentSize === 0) return;
    const count = contentCount(Boolean(props.autoFill), rootSize, contentSize);
    repeatParts(viewport, contentEntries(count), parts);
    const distance = props.autoFill ? contentSize * (count - 1) : contentSize;
    styles(root, { '--marquee-duration': `${distance / Math.max(0.001, props.speed ?? 50)}s` });
};
