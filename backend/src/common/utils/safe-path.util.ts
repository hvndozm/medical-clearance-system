import path from 'node:path';

/**
 * Path-safety helpers: stop path traversal on download and
 * make user-supplied file names safe to store and to put in headers.
 */

/**
 * Resolves `fileName` inside `baseDir` and returns the absolute path, or
 * null when the result would escape the folder (e.g. "../../etc/passwd").
 */
export function resolveInside(
  baseDir: string,
  fileName: string,
): string | null {
  const base = path.resolve(baseDir);
  const target = path.resolve(base, fileName);
  const relative = path.relative(base, target);

  if (
    relative === '' ||
    path.isAbsolute(relative) ||
    relative.split(path.sep)[0] === '..'
  ) {
    return null;
  }
  return target;
}

const MAX_FILE_NAME_LENGTH = 255;

/**
 * Basename only; removes control characters, slashes, backslashes and
 * quotes; trims; max 255 characters (the extension is kept when cutting).
 */
export function sanitizeFileName(name: string, fallback = 'document'): string {
  const baseName = name.split(/[/\\]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  let clean = baseName.replace(/[\u0000-\u001f\u007f"'`/\\]/g, '').trim();

  if (clean === '' || clean === '.' || clean === '..') {
    clean = fallback;
  }

  if (clean.length > MAX_FILE_NAME_LENGTH) {
    const dot = clean.lastIndexOf('.');
    const extension =
      dot > 0 && clean.length - dot <= 10 ? clean.slice(dot) : '';
    clean = clean.slice(0, MAX_FILE_NAME_LENGTH - extension.length) + extension;
  }
  return clean;
}

/**
 * Content-Disposition value for a download: an ASCII-only `filename` for old
 * clients plus an RFC 5987 `filename*` that keeps non-ASCII characters.
 */
export function attachmentDisposition(fileName: string): string {
  const safe = sanitizeFileName(fileName);
  const ascii = safe.replace(/[^\x20-\x7e]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
