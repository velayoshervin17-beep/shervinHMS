// A spreadsheet runs a cell that starts with one of these as a formula, so it gets an apostrophe in front.
const cell = value => { const text = String(value ?? ''); return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`; };

// Saves rows as a CSV file. columns: [heading, row => value]. The first character tells Excel the text is UTF-8.
export function downloadCsv(name, columns, rows) {
  const lines = [columns.map(([heading]) => cell(heading)), ...rows.map(row => columns.map(([, value]) => cell(value(row))))].map(line => line.join(','));
  const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
