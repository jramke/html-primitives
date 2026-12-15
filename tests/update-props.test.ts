// A prop changed at runtime means the same as the prop it was mounted with.
import { afterEach, expect, it, vi } from 'vitest';
import { getInstance, mountAll } from '../src';
import { ColorPicker } from '../src/components/color-picker/color-picker';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Combobox } from '../src/components/combobox/combobox';
import { Menu } from '../src/components/menu/menu';
import { Pagination } from '../src/components/pagination/pagination';
import { Select } from '../src/components/select/select';
import { resetPage } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve, 20));

function page(name: string, props: object, body: string) {
    document.head.innerHTML = `<script type="application/json" data-html-primitives>${JSON.stringify(
        {
            components: { [name]: { x: { props: { id: 'x', ...props } } } },
        }
    )}</script>`;
    document.body.innerHTML = body;
}

it('DatePicker: an ISO string', () => {
    page('datePicker', { value: ['2026-12-01'] }, '<div data-date-picker-root="x"></div>');
    mountAll('datePicker', ({ props }) => new DatePicker(props).init());
    const picker = getInstance<DatePicker>('datePicker', 'x')!;
    picker.updateProps({ value: ['2026-12-24'] });
    expect(picker.api.value.map(String)).toEqual(['2026-12-24']);
    expect(picker.api.valueAsString).toEqual(['12/24/2026']);
});

it('ColorPicker: a color string', () => {
    page('colorPicker', { value: '#ff0000' }, '<div data-color-picker-root="x"></div>');
    mountAll('colorPicker', ({ props }) => new ColorPicker(props).init());
    const picker = getInstance<ColorPicker>('colorPicker', 'x')!;
    picker.updateProps({ value: '#00ff00' } as any);
    expect(picker.api.value.toString('hex').toLowerCase()).toBe('#00ff00');
});

it('Pagination: the URLs of its pages', () => {
    page(
        'pagination',
        { count: 30, pageSize: 10, type: 'link', pageUrls: { 1: '/a', 2: '/b', 3: '/c' } },
        '<nav data-pagination-root="x"><a data-pagination-item="x" data-value="2"></a></nav>'
    );
    mountAll('pagination', ({ props }) => new Pagination(props).init());
    const link = document.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/b');
    getInstance<Pagination>('pagination', 'x')!.updateProps({ pageUrls: { 2: '/b?sort=name' } });
    expect(link.getAttribute('href')).toBe('/b?sort=name');
});

it('Select: other props leave the collection, and a wire shape replaces it', () => {
    page(
        'select',
        { collection: { items: [{ value: 'a', label: 'A' }] }, defaultValue: ['a'] },
        '<div data-select-root="x"></div>'
    );
    mountAll('select', ({ props }) => new Select(props).init());
    const select = getInstance<Select>('select', 'x')!;
    select.updateProps({ disabled: true });
    expect(select.api.collection.size).toBe(1);
    select.updateProps({ collection: { items: [{ value: 'b' }, { value: 'c' }] } });
    expect(select.api.collection.getValues()).toEqual(['b', 'c']);
});

it('Menu: a callback replaced at runtime, with what the menu does around it', async () => {
    page(
        'menu',
        { defaultOpen: true },
        `<div data-menu-content="x"><input data-menu-input="x">
        <div data-menu-item="x" data-value="one">One</div><div data-menu-item="x" data-value="two">Two</div></div>`
    );
    const before = vi.fn<() => void>();
    const after = vi.fn<() => void>();
    mountAll('menu', ({ props }) =>
        new Menu({ ...props, onOpenChange: before, onCheckedChange: before }).init()
    );
    const menu = getInstance<Menu>('menu', 'x')!;
    menu.updateProps({ onOpenChange: after, onCheckedChange: after });
    menu.filterItems('two');
    expect(document.querySelectorAll('[data-menu-item]')).toHaveLength(1);

    menu.api.setOpen(false);
    await tick();
    expect(after).toHaveBeenCalledWith(expect.objectContaining({ open: false }));
    expect(before).not.toHaveBeenCalled();
    // closing resets the filter, also with a callback of your own
    expect(document.querySelectorAll('[data-menu-item]')).toHaveLength(2);
});

it('Combobox: a callback replaced at runtime, the form around it still learns of a pick', async () => {
    page(
        'combobox',
        { collection: { items: [{ value: 'a', label: 'A' }] } },
        '<div data-combobox-root="x"><input data-combobox-input="x"></div>'
    );
    mountAll('combobox', ({ props }) => new Combobox(props).init());
    const changed = vi.fn<() => void>();
    const onSelect = vi.fn<() => void>();
    document.body.addEventListener('change', changed, { once: true });
    const combobox = getInstance<Combobox>('combobox', 'x')!;
    combobox.updateProps({ onSelect });
    combobox.api.selectValue('a');
    await tick();
    expect(onSelect).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledOnce();
});
