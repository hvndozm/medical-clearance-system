/**
 * Upload type checks: a file is accepted only when its
 * extension, its declared mimetype AND its real content (magic bytes) all
 * agree on PDF, JPEG or PNG.
 */

export type AllowedFileKind = 'pdf' | 'jpeg' | 'png';

interface AllowedExtension {
  kind: AllowedFileKind;
  mimeTypes: string[];
}

/** Allowed extensions (lower-case, with dot) → expected kind and mimetypes. */
export const ALLOWED_EXTENSIONS: Record<string, AllowedExtension> = {
  '.pdf': { kind: 'pdf', mimeTypes: ['application/pdf'] },
  '.jpg': { kind: 'jpeg', mimeTypes: ['image/jpeg'] },
  '.jpeg': { kind: 'jpeg', mimeTypes: ['image/jpeg'] },
  '.png': { kind: 'png', mimeTypes: ['image/png'] },
};

/** Content-Type used when downloading a stored file, by its extension. */
export const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

const SIGNATURES: { kind: AllowedFileKind; bytes: number[] }[] = [
  { kind: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { kind: 'png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { kind: 'jpeg', bytes: [0xff, 0xd8, 0xff] },
];

/** Detects the real file type from its first bytes, or null if not allowed. */
export function detectFileKind(buffer: Buffer): AllowedFileKind | null {
  for (const signature of SIGNATURES) {
    if (
      buffer.length >= signature.bytes.length &&
      signature.bytes.every((byte, index) => buffer[index] === byte)
    ) {
      return signature.kind;
    }
  }
  return null;
}

/** Lower-case extension including the dot ("" when there is none). */
export function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot).toLowerCase() : '';
}

/**
 * Returns the problems found with an upload (empty array = valid), and the
 * normalized extension to use for the stored file.
 */
export function checkUploadedFile(file: {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}): { extension: string; errors: string[] } {
  const extension = getExtension(file.originalname);

  // Multer runs with preservePath: true, so a name like "../../evil.pdf"
  // reaches us unchanged and can be rejected instead of silently trimmed.
  // eslint-disable-next-line no-control-regex
  if (/[/\\\u0000-\u001f\u007f]/.test(file.originalname)) {
    return {
      extension,
      errors: ['The file name must not contain a path or control characters.'],
    };
  }

  const allowed = ALLOWED_EXTENSIONS[extension];

  if (!allowed) {
    return {
      extension,
      errors: [
        'Only PDF, JPEG and PNG files (.pdf, .jpg, .jpeg, .png) are allowed.',
      ],
    };
  }
  if (file.size === 0) {
    return { extension, errors: ['The file is empty.'] };
  }

  const errors: string[] = [];
  if (!allowed.mimeTypes.includes(file.mimetype.toLowerCase())) {
    errors.push(
      `The file type (${file.mimetype}) does not match the ${extension} extension.`,
    );
  }
  if (detectFileKind(file.buffer) !== allowed.kind) {
    errors.push(`The file content is not a real ${extension} file.`);
  }
  return { extension, errors };
}
