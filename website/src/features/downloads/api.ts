import 'server-only';
import { serverApi } from '@/lib/api/server';
import type { Releases } from './types';
export async function readReleases(): Promise<{ releases: Releases; unavailable: boolean }> {
  try {
    return { releases: await serverApi<Releases>('/mobile/releases'), unavailable: false };
  } catch {
    return { releases: { android: null, ios: null, googlePlay: null }, unavailable: true };
  }
}
