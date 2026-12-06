// ==============================================================================
// Shrabon Motion — Pure TypeScript PDF 1.4 Generator (Zero Node fs / fontdeps)
// Works identically in Node.js and Cloudflare Workers (workerd).
// ==============================================================================

function escapePdfText(text: string): string {
  // Strip characters outside Latin-1 printable ASCII to prevent PDF parser corruption
  const ascii = text.replace(/[^\x20-\x7E]/g, (ch) => (ch === '৳' ? 'BDT ' : '-'));
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export interface PdfLine {
  text: string;
  bold?: boolean;
  size?: number;
  gapAfter?: number;
}

export function buildSimplePdf(title: string, subtitle: string, lines: PdfLine[]): Uint8Array {
  const ops: string[] = [];
  let y = 780;

  const pushText = (text: string, size: number, bold: boolean, x = 48) => {
    if (y < 52) return;
    const fontRef = bold ? '/F2' : '/F1';
    ops.push(`BT ${fontRef} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escapePdfText(text)}) Tj ET`);
  };

  pushText('VENTURES TRAVEL', 20, true);
  y -= 20;
  pushText(subtitle, 10, false);
  y -= 12;
  ops.push(`0.8 w 48 ${y} m 547 ${y} l S`);
  y -= 24;

  pushText(title, 14, true);
  y -= 22;

  for (const line of lines) {
    const sz = line.size ?? 10;
    pushText(line.text, sz, Boolean(line.bold));
    y -= (sz + 6 + (line.gapAfter ?? 0));
  }

  y = Math.min(y, 56);
  pushText('Issued electronically by Ventures Travel • Khilkhet, Dhaka 1229, Bangladesh', 8.5, false);

  const stream = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(body, 'utf8');
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(body);
}
