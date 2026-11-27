import path from 'node:path';
import {
  attachmentDisposition,
  resolveInside,
  sanitizeFileName,
} from './safe-path.util.js';

const BASE = path.resolve('storage', 'uploads');

describe('resolveInside', () => {
  it('resolves a plain file name inside the folder', () => {
    expect(resolveInside(BASE, 'a1b2.pdf')).toBe(path.join(BASE, 'a1b2.pdf'));
  });

  it.each([
    '../../etc/passwd',
    '..\\..\\Windows\\win.ini',
    'sub/../../outside.pdf',
    '/etc/passwd',
    'C:\\Windows\\win.ini',
    '',
    '.',
  ])('blocks %j', (name) => {
    expect(resolveInside(BASE, name)).toBeNull();
  });
});

describe('sanitizeFileName', () => {
  it('keeps only the base name and removes control characters and quotes', () => {
    expect(sanitizeFileName('C:\\fakepath\\Résumé.pdf')).toBe('Résumé.pdf');
    expect(sanitizeFileName('../../etc/"evil\'\u0007name.pdf')).toBe(
      'evilname.pdf',
    );
    expect(sanitizeFileName('lab\r\nresult.pdf')).toBe('labresult.pdf');
  });

  it('falls back when nothing usable is left', () => {
    expect(sanitizeFileName('..')).toBe('document');
    expect(sanitizeFileName('"""')).toBe('document');
  });

  it('cuts long names to 255 characters and keeps the extension', () => {
    const name = sanitizeFileName(`${'a'.repeat(300)}.pdf`);
    expect(name).toHaveLength(255);
    expect(name.endsWith('.pdf')).toBe(true);
  });
});

describe('attachmentDisposition', () => {
  it('sends an ASCII filename plus an encoded filename*', () => {
    expect(attachmentDisposition('Résumé.pdf')).toBe(
      `attachment; filename="R_sum_.pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9.pdf`,
    );
  });
});
