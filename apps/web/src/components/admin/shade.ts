/** A cell's background by its share of the most, light enough that ink text stays readable on the darkest. */
export function shade(share: number) {
  return share <= 0
    ? undefined
    : {
        backgroundColor: `color-mix(in oklab, var(--color-ink) ${Math.round(6 + Math.min(share, 1) * 28)}%, var(--color-paper))`,
      };
}
