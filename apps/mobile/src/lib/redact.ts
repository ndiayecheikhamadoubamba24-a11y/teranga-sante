/** Masque numéros de téléphone et emails dans un texte libre (même règle que l'assistant Baobi). */
export const redact = (t: string) =>
  t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email masqué]').replace(/(\+?\d[\d\s.-]{7,}\d)/g, '[numéro masqué]');
