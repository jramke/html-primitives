/** @internal The value of a Meter or a Progress as Zag shows it without a translation: as a percentage by default. */
export function formatValue(
    { value, percent }: { value: number | null; percent: number },
    formatter: Intl.NumberFormat
): string {
    if (value === null) return '';
    return formatter.format(
        formatter.resolvedOptions().style === 'percent' ? percent / 100 : value
    );
}
