// The components of the benchmark page, mounted as a page would mount them.
import { mountAll } from '../src';
import { Accordion } from '../src/components/accordion/accordion';
import { Checkbox } from '../src/components/checkbox/checkbox';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { Dialog } from '../src/components/dialog/dialog';
import { Progress } from '../src/components/progress/progress';
import { Select } from '../src/components/select/select';
import { Slider } from '../src/components/slider/slider';
import { Switch } from '../src/components/switch/switch';
import { Tabs } from '../src/components/tabs/tabs';

const classes = {
    accordion: Accordion,
    checkbox: Checkbox,
    collapsible: Collapsible,
    dialog: Dialog,
    progress: Progress,
    select: Select,
    slider: Slider,
    switch: Switch,
    tabs: Tabs,
};
for (const [name, Class] of Object.entries(classes)) {
    mountAll(name, ({ props }) => new (Class as any)(props).init());
}
