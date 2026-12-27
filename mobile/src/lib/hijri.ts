const MONTHS = /Muharram|Safar|Rabi|Jumada|Rajab|Sha|Ramadan|Shawwal|Dhu/i;
/** Islamic date (Umm al-Qura), or "" on phones without that calendar. */
export function hijri(d: Date, day = true) {
  try {
    const text = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: day ? 'numeric' : undefined,
      month: 'long',
      year: 'numeric',
    }).format(d);
    return MONTHS.test(text) ? text.replace(/\s?AH$/, '') : '';
  } catch {
    return '';
  }
}
