// Reading and writing CSV files (Phase 1b spec 5.3). Pure, no imports, so its tests run on Node
// directly; the import page reads the file in the browser with the same code.

/** The separator the first line uses most: a comma, or the semicolon or tab some Excel versions write. */
function separatorOf(text: string): string {
  let quoted = false;
  const seen: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && char in seen) seen[char]!++;
  }
  return Object.entries(seen).sort((a, b) => b[1] - a[1])[0]![0];
}

/**
 * The rows of a CSV file, as text. Handles quotes, separators and line breaks inside a quoted
 * value, a byte-order mark, and Windows line endings. Blank lines are kept as rows, so a row's place
 * here is its row number in a spreadsheet, less one.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\ufeff/, '');
  const separator = separatorOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const endValue = () => {
    row.push(value);
    value = '';
  };
  const endRow = () => {
    endValue();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && value.trim() === '') {
      value = '';
      quoted = true;
    } else if (char === separator) endValue();
    else if (char === '\n') endRow();
    else if (char === '\r') {
      if (text[i + 1] !== '\n') endRow();
    } else value += char;
  }
  // The last line, unless the file ended with a line break.
  if (value !== '' || row.length > 0) endRow();
  return rows;
}

/** A text a spreadsheet would run as a formula, made plain text by a leading apostrophe. */
const harmless = (value: string | number) => (typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value));

/**
 * A CSV file for Excel: opened as UTF-8, every value quoted and none taken for a formula. Semicolons,
 * because Excel splits on the computer's own list separator, and with Vietnamese settings that is one.
 */
export const toCsv = (rows: (string | number)[][]): string =>
  `\ufeff${rows.map((row) => row.map((value) => `"${harmless(value).replace(/"/g, '""')}"`).join(';')).join('\r\n')}\r\n`;
