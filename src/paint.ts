// Every paint function, by the name of its export. Each lives next to its component:
// src/components/<name>/<name>.paint.ts.

import { paint as accordion } from './components/accordion/accordion.paint';
import { paint as avatar } from './components/avatar/avatar.paint';
import { paint as checkbox } from './components/checkbox/checkbox.paint';
import { paint as collapsible } from './components/collapsible/collapsible.paint';
import { paint as combobox } from './components/combobox/combobox.paint';
import { paint as dialog } from './components/dialog/dialog.paint';
import { paint as fileUpload } from './components/file-upload/file-upload.paint';
import { paint as menu } from './components/menu/menu.paint';
import { paint as pagination } from './components/pagination/pagination.paint';
import { paint as popover } from './components/popover/popover.paint';
import { paint as progress } from './components/progress/progress.paint';
import { paint as radioGroup } from './components/radio-group/radio-group.paint';
import { paint as ratingGroup } from './components/rating-group/rating-group.paint';
import { paint as scrollArea } from './components/scroll-area/scroll-area.paint';
import { paint as select } from './components/select/select.paint';
import { paint as slider } from './components/slider/slider.paint';
import { paint as switch_ } from './components/switch/switch.paint';
import { paint as tabs } from './components/tabs/tabs.paint';
import { paint as toggle } from './components/toggle/toggle.paint';
import { paint as toggleGroup } from './components/toggle-group/toggle-group.paint';
import { paint as tooltip } from './components/tooltip/tooltip.paint';
import { paint as clipboard } from './components/clipboard/clipboard.paint';
import { paint as navigationMenu } from './components/navigation-menu/navigation-menu.paint';
import { paint as numberInput } from './components/number-input/number-input.paint';
import { paint as passwordInput } from './components/password-input/password-input.paint';
import { paint as marquee } from './components/marquee/marquee.paint';
import { paint as datePicker } from './components/date-picker/date-picker.paint';
import { paint as drawer } from './components/drawer/drawer.paint';
import { paint as hoverCard } from './components/hover-card/hover-card.paint';
import { paint as editable } from './components/editable/editable.paint';
import { paint as meter } from './components/meter/meter.paint';
import { paint as pinInput } from './components/pin-input/pin-input.paint';
import { paint as checkboxGroup } from './components/checkbox-group/checkbox-group.paint';
import { paint as field } from './components/field/field.paint';
import { paint as fieldArray } from './components/field-array/field-array.paint';
import { paint as fieldset } from './components/fieldset/fieldset.paint';
import { paint as form } from './components/form/form.paint';
import { paint as button } from './components/button/button.paint';
import { paint as input } from './components/input/input.paint';
import { paint as textarea } from './components/textarea/textarea.paint';
import type { Paint } from './paint/runtime';

/** Every paint function, by component name. */
export const paints: Record<string, Paint> = {
    accordion,
    avatar,
    button,
    checkbox,
    checkboxGroup,
    field,
    fieldArray,
    fieldset,
    form,
    input,
    textarea,
    collapsible,
    combobox,
    dialog,
    fileUpload,
    menu,
    pagination,
    popover,
    progress,
    radioGroup,
    ratingGroup,
    scrollArea,
    select,
    slider,
    switch: switch_,
    tabs,
    toggle,
    toggleGroup,
    tooltip,
    clipboard,
    navigationMenu,
    numberInput,
    passwordInput,
    marquee,
    datePicker,
    drawer,
    hoverCard,
    editable,
    meter,
    pinInput,
};

export {
    accordion,
    avatar,
    button,
    checkbox,
    collapsible,
    combobox,
    dialog,
    fileUpload,
    menu,
    pagination,
    popover,
    progress,
    radioGroup,
    ratingGroup,
    scrollArea,
    select,
    slider,
    switch_,
    tabs,
    toggle,
    toggleGroup,
    tooltip,
    clipboard,
    navigationMenu,
    numberInput,
    passwordInput,
    marquee,
    datePicker,
    drawer,
    hoverCard,
    editable,
    meter,
    pinInput,
};
export { paintPage, set, startPainting, text } from './paint/runtime';
export type { Paint, PaintContext } from './paint/runtime';
