export interface NativePlaybackError {
  error?: {
    errorString?: string;
    errorException?: string;
    localizedDescription?: string;
    code?: string | number;
    what?: number;
    extra?: number;
  };
}

export function playbackErrorMessage(event?: NativePlaybackError): string {
  const error = event?.error;
  const detail = [
    error?.errorException,
    error?.errorString,
    error?.localizedDescription,
  ]
    .filter(Boolean)
    .join(' ');
  if (
    /(?:response code\s*:?\s*|HTTP\s+)(?:401|403)\b|\bAccessDenied\b/i.test(
      detail,
    )
  ) {
    return 'The playlist server denied access to this stream. Try another title or contact your playlist provider.';
  }
  if (/(?:response code\s*:?\s*|HTTP\s+)404\b/i.test(detail)) {
    return 'The playlist server could not find this stream. Try another title or contact your playlist provider.';
  }
  const code =
    error?.code ??
    (error?.what == null ? null : `${error.what}/${error.extra ?? '?'}`);
  return code == null
    ? 'Could not play this stream. Try again or check another title in your playlist.'
    : `Could not play this stream (${code}). Try another title in your playlist.`;
}
