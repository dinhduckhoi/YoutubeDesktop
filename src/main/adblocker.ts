import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import fetch from 'cross-fetch';
import { ElectronBlocker } from '@ghostery/adblocker-electron';
import type { Session } from 'electron';

export interface AdblockerHandle {
  disable(): void;
}

export interface AdblockerInitializationResult {
  handle: AdblockerHandle;
  strategy: 'prebuilt-ads-and-tracking' | 'fallback-remote-lists';
}

export interface AdblockerOptions {
  debug?: boolean;
}

interface RequestLike {
  url?: unknown;
  type?: unknown;
}

const FILTER_LIST_URLS = [
  'https://easylist.to/easylist/easylist.txt',
  'https://easylist.to/easylist/easyprivacy.txt',
  'https://secure.fanboy.co.nz/fanboy-annoyance.txt',
] as const;

const YOUTUBE_PLAYBACK_EXCEPTION_RULES = [
  '@@||*.googlevideo.com^$domain=youtube.com|youtu.be',
  '@@||youtubei.googleapis.com^$domain=youtube.com|youtu.be',
  '@@||www.youtube.com/youtubei/v1/player^$domain=youtube.com|youtu.be',
  '@@||www.youtube.com/youtubei/v1/next^$domain=youtube.com|youtu.be',
  '@@||www.youtube.com/youtubei/v1/browse^$domain=youtube.com|youtu.be',
  '@@||www.youtube.com/api/stats/qoe^$domain=youtube.com|youtu.be',
] as const;

let adblockerInitializationPromise: Promise<AdblockerInitializationResult> | null = null;
let adblockerInitialized = false;

async function createCacheAdapter(cacheFilePath: string, options: AdblockerOptions) {
  const isDebugEnabled = options.debug === true;

  await mkdir(path.dirname(cacheFilePath), { recursive: true });

  return {
    path: cacheFilePath,
    read: async (filePath: string): Promise<Uint8Array> => {
      if (isDebugEnabled) {
        console.info('[adblock] cache read attempt:', filePath);
      }

      return await readFile(filePath);
    },
    write: async (filePath: string, buffer: Uint8Array): Promise<void> => {
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, buffer);

      if (isDebugEnabled) {
        console.info('[adblock] cache write success:', filePath, `(bytes=${buffer.byteLength})`);
      }
    },
  };
}

function requestUrlFromUnknownRequest(request: unknown): string {
  if (typeof request === 'object' && request !== null && 'url' in request) {
    const candidateUrl = (request as { url?: unknown }).url;

    if (typeof candidateUrl === 'string') {
      return candidateUrl;
    }
  }

  return 'unknown-url';
}

function requestTypeFromUnknownRequest(request: unknown): string {
  if (typeof request === 'object' && request !== null && 'type' in request) {
    const candidateType = (request as RequestLike).type;

    if (typeof candidateType === 'string') {
      return candidateType;
    }
  }

  return 'unknown-type';
}

function isEssentialPlaybackUrl(rawUrl: string): boolean {
  try {
    const parsedUrl = new URL(rawUrl);
    const { hostname, pathname } = parsedUrl;

    if (hostname.endsWith('.googlevideo.com') || hostname === 'googlevideo.com') {
      return true;
    }

    if (hostname === 'youtubei.googleapis.com') {
      return true;
    }

    if (hostname === 'www.youtube.com') {
      if (
        pathname === '/youtubei/v1/player' ||
        pathname === '/youtubei/v1/next' ||
        pathname === '/youtubei/v1/browse'
      ) {
        return true;
      }

      if (pathname === '/api/stats/qoe') {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

function applyYoutubePlaybackAllowlist(blocker: ElectronBlocker): void {
  blocker.updateFromDiff({
    added: [...YOUTUBE_PLAYBACK_EXCEPTION_RULES],
    removed: [],
  });
}

function attachBlockingDebugLogs(blocker: ElectronBlocker): void {
  let blockedRequestCount = 0;

  blocker.on('request-blocked', (request) => {
    blockedRequestCount += 1;
    const blockedUrl = requestUrlFromUnknownRequest(request);
    const blockedType = requestTypeFromUnknownRequest(request);

    if (isEssentialPlaybackUrl(blockedUrl)) {
      console.warn('[adblock] WARNING essential playback request blocked:', blockedType, blockedUrl);
    }

    if (blockedRequestCount <= 20 || blockedRequestCount % 100 === 0) {
      console.info('[adblock] blocked:', blockedType, blockedUrl);
    }
  });

  blocker.on('request-redirected', () => {
    if (blockedRequestCount % 100 === 0) {
      console.info('[adblock] blocked+redirected requests:', blockedRequestCount);
    }
  });

  blocker.on('csp-injected', () => undefined);
}

export async function initializeAdblocker(
  targetSession: Session,
  cacheFilePath: string,
  options: AdblockerOptions = {},
): Promise<AdblockerInitializationResult> {
  const isDebugEnabled = options.debug === true;

  if (adblockerInitialized) {
    return {
      handle: {
        disable: () => undefined,
      },
      strategy: 'prebuilt-ads-and-tracking',
    };
  }

  if (isDebugEnabled) {
    console.info('[adblock] initialization start');
    console.info('[adblock] target session partition:', targetSession.getStoragePath() ?? 'default-session');
  }

  const cacheAdapter = await createCacheAdapter(cacheFilePath, options);

  let blocker: ElectronBlocker;
  let strategy: AdblockerInitializationResult['strategy'];

  try {
    blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, cacheAdapter);
    strategy = 'prebuilt-ads-and-tracking';

    if (isDebugEnabled) {
      console.info('[adblock] prebuilt ads+tracking lists loaded successfully');
    }
  } catch (error) {
    console.error('Prebuilt adblock engine failed, falling back to remote lists:', error);
    blocker = await ElectronBlocker.fromLists(fetch, [...FILTER_LIST_URLS], {}, cacheAdapter);
    strategy = 'fallback-remote-lists';

    if (isDebugEnabled) {
      console.info('[adblock] fallback remote lists loaded successfully');
    }
  }

  applyYoutubePlaybackAllowlist(blocker);

  if (isDebugEnabled) {
    console.info('[adblock] applied YouTube playback allowlist exceptions');
  }

  if (isDebugEnabled) {
    const loadedFilters = blocker.getFilters();
    console.info(
      '[adblock] filter counts:',
      `network=${loadedFilters.networkFilters.length}`,
      `cosmetic=${loadedFilters.cosmeticFilters.length}`,
    );
  }

  if (isDebugEnabled) {
    attachBlockingDebugLogs(blocker);
  }

  const blockingContext = blocker.enableBlockingInSession(targetSession);
  adblockerInitialized = true;

  console.info('[adblock] active on session.defaultSession with strategy:', strategy);

  return {
    handle: {
      disable: () => {
        blockingContext.disable();
      },
    },
    strategy,
  };
}

export function startAdblockerInitialization(
  targetSession: Session,
  cacheFilePath: string,
  options: AdblockerOptions = {},
): Promise<AdblockerInitializationResult> {
  if (adblockerInitializationPromise !== null) {
    return adblockerInitializationPromise;
  }

  adblockerInitializationPromise = initializeAdblocker(targetSession, cacheFilePath, options).catch((error) => {
    adblockerInitializationPromise = null;
    throw error;
  });

  return adblockerInitializationPromise;
}