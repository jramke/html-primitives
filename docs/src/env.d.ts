declare namespace App {
    interface Locals {
        croquis: import('@croquis/ui/ssr').Collector;
        /** The HTML of every `<Portal>`, written before `</body>` once the page rendered. */
        portals: string[];
    }
}
