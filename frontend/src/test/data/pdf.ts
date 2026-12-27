/** Enough of the format to write small books with known words in known places. */

export interface Line { x: number; y: number; size: number; text: string; bold?: boolean; colour?: string }
export interface Box { x: number; y: number; width: number; height: number; colour: string }
/** `pixels` are three bytes each, row by row, as letters of one byte. */
export interface Picture { x: number; y: number; width: number; height: number; side: number; pixels: string }
export interface Sheet { width: number; height: number; boxes: Box[]; lines: Line[]; picture?: Picture }

/** Of Helvetica, from the space on, in thousandths of the size. */
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

const BOLD_WIDTHS = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]

export const widthOf = (text: string, size: number, bold = false) =>
  [...text].reduce((sum, letter) => sum + ((bold ? BOLD_WIDTHS : WIDTHS)[letter.charCodeAt(0) - 32] ?? 556), 0) * (size / 1000)

const paint = (colour: string) => `${[1, 3, 5].map((at) => (parseInt(colour.slice(at, at + 2), 16) / 255).toFixed(3)).join(' ')} rg`

const contentOf = ({ height, boxes, lines, picture }: Sheet) => [
  ...boxes.map(({ x, y, width, height: tall, colour }) => `${paint(colour)} ${x} ${height - y - tall} ${width} ${tall} re f`),
  ...lines.map(({ x, y, size, text, bold, colour = '#221b18' }) =>
    `BT ${paint(colour)} /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${height - y} Td (${text.replace(/[\\()]/g, '\\$&')}) Tj ET`),
  ...(picture ? [`q ${picture.width} 0 0 ${picture.height} ${picture.x} ${height - picture.y - picture.height} cm /P Do Q`] : []),
].join('\n')

export function pdfOf(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const first = 5
  const pictures = sheets.flatMap(({ picture }) => picture ?? [])
  const placeOf = (picture: Picture) => first + sheets.length * 2 + pictures.indexOf(picture)
  const kids = sheets.map((_, index) => `${first + index * 2} 0 R`)
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${sheets.length} /Kids [${kids.join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    ...sheets.flatMap((sheet, index) => {
      const content = contentOf(sheet)
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${sheet.width} ${sheet.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${sheet.picture ? ` /XObject << /P ${placeOf(sheet.picture)} 0 R >>` : ''} >> /Contents ${first + index * 2 + 1} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ]
    }),
    ...pictures.map(({ side, pixels }) =>
      `<< /Type /XObject /Subtype /Image /Width ${side} /Height ${side} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${pixels.length} >>\nstream\n${pixels}\nendstream`),
  ]
  let written = '%PDF-1.7\n'
  const places = objects.map((object, index) => {
    const at = written.length
    written += `${index + 1} 0 obj\n${object}\nendobj\n`
    return at
  })
  const table = written.length
  written += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`
  written += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`
  return Uint8Array.from(written, (letter) => letter.charCodeAt(0))
}
