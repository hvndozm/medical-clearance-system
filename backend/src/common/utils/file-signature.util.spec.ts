import { checkUploadedFile, detectFileKind } from './file-signature.util.js';

const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const TEXT = Buffer.from('hello world');

const upload = (originalname: string, mimetype: string, buffer: Buffer) =>
  checkUploadedFile({ originalname, mimetype, buffer, size: buffer.length });

describe('detectFileKind', () => {
  it('recognises PDF, PNG and JPEG magic bytes', () => {
    expect(detectFileKind(PDF)).toBe('pdf');
    expect(detectFileKind(PNG)).toBe('png');
    expect(detectFileKind(JPEG)).toBe('jpeg');
  });

  it('returns null for anything else', () => {
    expect(detectFileKind(TEXT)).toBeNull();
    expect(detectFileKind(Buffer.alloc(0))).toBeNull();
  });
});

describe('checkUploadedFile', () => {
  it('accepts a real PDF, PNG and JPEG (any extension case)', () => {
    expect(upload('lab.pdf', 'application/pdf', PDF).errors).toEqual([]);
    expect(upload('scan.png', 'image/png', PNG).errors).toEqual([]);
    expect(upload('XRAY.JPEG', 'image/jpeg', JPEG).errors).toEqual([]);
  });

  it('rejects text renamed to .pdf (magic bytes)', () => {
    expect(upload('fake.pdf', 'application/pdf', TEXT).errors).toHaveLength(1);
  });

  it('rejects a mimetype that does not match the extension', () => {
    expect(upload('lab.pdf', 'image/png', PDF).errors).toHaveLength(1);
  });

  it('rejects other extensions, including double extensions', () => {
    expect(upload('virus.exe', 'application/pdf', PDF).errors).toHaveLength(1);
    expect(upload('x.pdf.exe', 'application/pdf', PDF).errors).toHaveLength(1);
  });

  it('rejects empty files and names containing a path', () => {
    expect(
      upload('empty.pdf', 'application/pdf', Buffer.alloc(0)).errors,
    ).toHaveLength(1);
    expect(
      upload('../../evil.pdf', 'application/pdf', PDF).errors,
    ).toHaveLength(1);
    expect(upload('..\\evil.pdf', 'application/pdf', PDF).errors).toHaveLength(
      1,
    );
  });
});
