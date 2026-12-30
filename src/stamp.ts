import { PDFDocument, StandardFonts, degrees, rgb, LineCapStyle } from 'pdf-lib';

/** x, y (top-left) and width are fractions of the displayed page; y is relative to its height. */
type Box = { id: string; page: number; x: number; y: number; width: number; aspect: number };

export type Item =
  | (Box & { kind: 'image'; base64: string; mime: 'image/png' | 'image/jpeg' })
  | (Box & { kind: 'text'; text: string })
  | (Box & { kind: 'check' });

/** Text is drawn at this fraction of its box height. */
export const TEXT_SCALE = 0.8;

export async function stamp(source: Uint8Array, items: Item[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(source);
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  for (const item of items) {
    const page = pdf.getPage(item.page);
    const crop = page.getCropBox();
    const angle = ((page.getRotation().angle % 360) + 360) % 360;
    const sideways = angle % 180 !== 0;
    const viewWidth = sideways ? crop.height : crop.width;
    const viewHeight = sideways ? crop.width : crop.height;

    const width = item.width * viewWidth;
    const height = width / item.aspect;
    const left = item.x * viewWidth;
    const top = item.y * viewHeight;

    // Maps a point on the displayed page (origin top-left) to PDF user space.
    const at = (vx: number, vy: number) => {
      const [x, y] =
        angle === 90 ? [vy, vx]
        : angle === 180 ? [crop.width - vx, vy]
        : angle === 270 ? [crop.width - vy, crop.height - vx]
        : [vx, crop.height - vy];
      return { x: crop.x + x, y: crop.y + y };
    };
    const rotate = degrees(angle);

    if (item.kind === 'image') {
      const image = item.mime === 'image/png' ? await pdf.embedPng(item.base64) : await pdf.embedJpg(item.base64);
      page.drawImage(image, { ...at(left, top + height), width, height, rotate });
    } else if (item.kind === 'text') {
      const size = height * TEXT_SCALE;
      page.drawText(item.text, { ...at(left, top + height * TEXT_SCALE), size, font, rotate, color: rgb(0, 0, 0) });
    } else {
      const points = [[0.15, 0.55], [0.4, 0.8], [0.85, 0.2]].map(([px, py]) => at(left + px * width, top + py * height));
      for (let i = 0; i < 2; i++) {
        page.drawLine({ start: points[i], end: points[i + 1], thickness: width * 0.1, lineCap: LineCapStyle.Round });
      }
    }
  }
  return pdf.save();
}

/** Width / height of a text box. Throws if the text has characters Helvetica cannot draw. */
export async function textAspect(text: string): Promise<number> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  return font.widthOfTextAtSize(text, TEXT_SCALE);
}
