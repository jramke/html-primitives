declare namespace App {
    interface Locals {
        vanillaPrimitives: import('vanilla-primitives/ssr').Collector;
        /** The HTML of every `<Portal>`, written before `</body>` once the page rendered. */
        portals: string[];
    }
}
