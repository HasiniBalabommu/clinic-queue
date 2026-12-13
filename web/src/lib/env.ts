/** Reads a setting and drops the spaces, line breaks and quotes that often come along when a value is pasted. */
export function env(name: string): string {
  const v = (process.env[name] ?? '').trim();
  return (/^(["']).*\1$/s.test(v) ? v.slice(1, -1) : v).trim();
}
