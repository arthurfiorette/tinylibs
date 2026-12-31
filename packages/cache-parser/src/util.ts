export function isDuration(val: unknown): boolean {
  return typeof val === 'string'
    ? /^\d+$/.test(val)
    : typeof val === 'number' && val >= 0 && val < Number.POSITIVE_INFINITY;
}

/** RFC 9111 section 1.2.2 reads overflowing values as 2^31 instead of dropping them. */
export function toDeltaSeconds(val: unknown): number {
  return Math.min(Math.floor(val as number), 2147483648);
}

export function isTruthy(val: unknown): boolean {
  return (
    val === true ||
    typeof val === 'number' ||
    (typeof val === 'string' && val !== 'false')
  );
}

// Quoted values may contain commas: `private="set-cookie, authorization"`
const DIRECTIVE = /([^,][^,=]*)(?:=\s*(?:"((?:\\.|[^"\\])*)"\s*(?=,|$)|([^,]*)))?/g;

export function parseRawHeaders(headerStr: string): Record<string, string | true> {
  const headers: Record<string, string | true> = {};
  const lower = headerStr.toLowerCase();
  let match: RegExpExecArray | null;

  // exec() throws on huge quoted values, which would leave a stale index for the next call
  DIRECTIVE.lastIndex = 0;

  // biome-ignore lint/suspicious/noAssignInExpressions: fastest way to iterate matches
  while ((match = DIRECTIVE.exec(lower))) {
    // RFC 9111 section 4.2.1: the first occurrence of a duplicate directive is used
    headers[match[1]!.trim()] ||= match[2] || match[3]?.trim() || true;
  }

  return headers;
}
