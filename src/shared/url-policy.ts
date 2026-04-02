const ALLOWED_HOST_SUFFIXES = [
  'youtube.com',
  'youtu.be',
  'ytimg.com',
  'googlevideo.com',
  'ggpht.com',
  'youtubei.googleapis.com',
  'google.com',
  'googleusercontent.com',
  'gstatic.com',
] as const;

export function parseHttpUrl(rawUrl: string): URL | null {
  try {
    const parsedUrl = new URL(rawUrl);

    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return null;
    }

    return parsedUrl;
  } catch {
    return null;
  }
}

export function isAllowedYoutubeUrl(rawUrl: string): boolean {
  const parsedUrl = parseHttpUrl(rawUrl);

  if (parsedUrl === null) {
    return false;
  }

  return ALLOWED_HOST_SUFFIXES.some((allowedSuffix) => {
    return (
      parsedUrl.hostname === allowedSuffix ||
      parsedUrl.hostname.endsWith(`.${allowedSuffix}`)
    );
  });
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  return parseHttpUrl(rawUrl) !== null;
}