// The groups of a Select or Combobox, built in the browser from an `itemGroupTemplate`: a server
// that does not run JavaScript renders the items flat, and the paint step and the component put
// them into their groups, as the collection groups them. No Zag import: the paint step runs it.

/**
 * @internal
 *
 * Puts every item into the element of its group, cloned from the template for a group the list
 * does not hold yet, in the order of `groups`, before the template. A group and its label get the
 * group as `data-value`, an empty label its text.
 *
 * @param template - The `itemGroupTemplate`, its root the group, a label part inside it.
 * @param groups - The values of the items by group, in order.
 * @param find - The element of a part in the list: `item` by value, `itemGroup` by group.
 * @param attr - The marker of a part, e.g. `data-select-item-group-label`.
 */
export function placeGroups(
    template: HTMLTemplateElement,
    groups: Array<[string, string[]]>,
    find: (part: 'item' | 'itemGroup', value: string) => Element | null,
    attr: (part: string) => string
): void {
    const list = template.parentElement;
    if (!list) return;
    for (const [group, values] of groups) {
        let el = find('itemGroup', group);
        if (!el) {
            const clone = template.content.firstElementChild?.cloneNode(true) as
                | Element
                | undefined;
            // ponytail: a template the parser has not finished yet is left to the component
            if (!clone?.hasAttribute(attr('itemGroup'))) return;
            el = clone;
            el.setAttribute('data-value', group);
            const label = el.querySelector(`[${attr('itemGroupLabel')}]`);
            if (label) {
                label.setAttribute('data-value', group);
                if (!label.textContent?.trim()) label.textContent = group;
            }
        }
        if (el.nextElementSibling !== template) template.before(el);
        for (const value of values) {
            const item = find('item', value);
            if (item && item.parentElement !== el) el.append(item);
        }
    }
}
