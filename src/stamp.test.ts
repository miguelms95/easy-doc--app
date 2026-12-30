import { writeFileSync } from 'node:fs';
import { PDFDocument, degrees } from 'pdf-lib';
import { stamp, type Item } from './stamp.ts';

// One page per rotation; each gets a red square, text and a check at the same displayed spot.
const red = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==';
const pdf = await PDFDocument.create();
const items: Item[] = [];
[0, 90, 180, 270].forEach((angle, page) => {
  pdf.addPage(angle % 180 ? [842, 595] : [595, 842]).setRotation(degrees(angle));
  items.push(
    { id: `i${page}`, kind: 'image', page, x: 0.1, y: 0.1, width: 0.2, aspect: 1, base64: red, mime: 'image/png' },
    { id: `t${page}`, kind: 'text', page, x: 0.1, y: 0.4, width: 0.5, aspect: 8, text: 'Peña, 30/12/2026 €' },
    { id: `c${page}`, kind: 'check', page, x: 0.7, y: 0.7, width: 0.1, aspect: 1 },
  );
});
writeFileSync(process.argv[2], await stamp(await pdf.save(), items));
