export function matchesFileType(bytes: Buffer, type: string): boolean {
  switch (type) {
    case 'image/jpeg':
      return (
        bytes.length >= 3 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255
      );
    case 'image/png':
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'image/webp':
      return (
        bytes.toString('latin1', 0, 4) === 'RIFF' &&
        bytes.toString('latin1', 8, 12) === 'WEBP'
      );
    case 'application/pdf':
      return bytes.toString('latin1', 0, 5) === '%PDF-';
    default:
      return false;
  }
}
