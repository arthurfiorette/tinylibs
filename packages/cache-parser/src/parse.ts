import type { CacheControl } from './index';
import { cacheControlSymbol } from './internal';
import { isDuration, isTruthy, parseRawHeaders, toDeltaSeconds } from './util';

/**
 * Parses the Cache-Control header.
 *
 * You can check if a object was returned by this function with {@link isCacheControl} .
 *
 * @param {string} Header The header to parse
 * @returns {CacheControl} The parsed cache control header
 */
export function parse(headerStr?: string): CacheControl {
  const header: CacheControl = Object.defineProperty({}, cacheControlSymbol, {
    enumerable: false,
    value: 1
  });

  if (!headerStr || typeof headerStr !== 'string') {
    return header;
  }

  const headers = parseRawHeaders(headerStr);

  const maxAge = headers['max-age'];
  const maxStale = headers['max-stale'];
  const minFresh = headers['min-fresh'];
  const sMaxAge = headers['s-maxage'];
  const staleIfError = headers['stale-if-error'];
  const staleWhileRevalidate = headers['stale-while-revalidate'];

  // RFC 8246 section 2: arguments of immutable must be ignored
  if (headers.immutable) {
    header.immutable = true;
  }

  if (isDuration(maxAge)) {
    header.maxAge = toDeltaSeconds(maxAge);
  }

  if (isDuration(maxStale)) {
    header.maxStale = toDeltaSeconds(maxStale);
  }

  if (isDuration(minFresh)) {
    header.minFresh = toDeltaSeconds(minFresh);
  }

  // Restrictive directives apply whenever present, even as `no-store=false`. Other caches
  // ignore the argument, so honoring it here would make the response look less restricted.
  if (headers['must-revalidate']) {
    header.mustRevalidate = true;
  }

  if (isTruthy(headers['must-understand'])) {
    header.mustUnderstand = true;
  }

  if (headers['no-cache']) {
    header.noCache = true;
  }

  if (headers['no-store']) {
    header.noStore = true;
  }

  if (headers['no-transform']) {
    header.noTransform = true;
  }

  if (isTruthy(headers['only-if-cached'])) {
    header.onlyIfCached = true;
  }

  if (headers.private) {
    header.private = true;
  }

  if (headers['proxy-revalidate']) {
    header.proxyRevalidate = true;
  }

  if (isTruthy(headers.public)) {
    header.public = true;
  }

  if (isDuration(sMaxAge)) {
    header.sMaxAge = toDeltaSeconds(sMaxAge);
  }

  if (isDuration(staleIfError)) {
    header.staleIfError = toDeltaSeconds(staleIfError);
  }

  if (isDuration(staleWhileRevalidate)) {
    header.staleWhileRevalidate = toDeltaSeconds(staleWhileRevalidate);
  }

  return header;
}
