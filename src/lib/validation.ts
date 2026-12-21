const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PACKAGE_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const HANDLE_RE = /^[a-z0-9_]{3,24}$/;

export const ALLOWED_PACKAGE_EXTENSIONS = ['.nbpkg', '.tar.gz', '.tgz', '.zip'];
export const MAX_PACKAGE_BYTES = 25 * 1024 * 1024;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidHandle(value: string): boolean {
  return HANDLE_RE.test(value.trim());
}

export function isValidPackageId(value: string): boolean {
  const v = value.trim();
  return v.length >= 2 && v.length <= 64 && PACKAGE_ID_RE.test(v);
}

export function isValidSemver(value: string): boolean {
  return SEMVER_RE.test(value.trim());
}

export function isValidHttpUrl(value: string, requireHttps = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (requireHttps) {
      return parsed.protocol === 'https:';
    }
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hasAllowedPackageExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_PACKAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function computeSha256Hex(file: File): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto SHA-256 is unavailable in this browser context.');
  }
  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
