import { z } from 'zod';
export const version = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
export const installUrl = z
  .url({ protocol: /^https$/ })
  .max(1000)
  .refine((value) => {
    const u = new URL(value);
    return (
      !u.username &&
      !u.password &&
      !u.port &&
      !u.hash &&
      ((u.hostname === 'apps.apple.com' && /\/id\d+/.test(u.pathname)) ||
        (u.hostname === 'testflight.apple.com' && /^\/join\/[A-Za-z0-9]+\/?$/.test(u.pathname)) ||
        (u.hostname === 'play.google.com' && u.pathname === '/store/apps/details'))
    );
  }, 'Use an official App Store, TestFlight or Google Play installation URL.');
export const releaseFile = z
  .object({
    platform: z.enum(['android', 'ios']),
    distribution: z.enum(['direct', 'store']),
    version,
    buildId: z.uuid(),
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    format: z.enum(['apk', 'aab', 'ipa']),
    file: z.string().min(1).max(200),
    size: z.number().int().positive().max(2147483648),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    runtimeVersion: z.string().max(200).optional(),
    buildNumber: z.string().max(40).optional(),
  })
  .refine(
    (v) =>
      v.platform === 'ios'
        ? v.distribution === 'store' && v.format === 'ipa'
        : v.distribution === 'direct'
          ? v.format === 'apk'
          : v.format === 'aab',
    'Artifact does not match its distribution.',
  );
export const manifest = z
  .object({ version, generatedAt: z.iso.datetime(), files: z.array(releaseFile).min(1).max(3) })
  .refine(
    (v) => v.files.every((f) => f.version === v.version),
    'All artifacts must belong to the same app version.',
  )
  .refine(
    (v) => new Set(v.files.map((f) => f.platform + ':' + f.distribution)).size === v.files.length,
    'Include one artifact per platform and distribution.',
  );
export const publicRelease = z.object({
  id: z.uuid(),
  version,
  publishedAt: z.string(),
  size: z.number().int().positive(),
  sha256: z.string(),
  installUrl: z.url().nullable(),
});
export const releaseListing = z.object({
  android: publicRelease.nullable(),
  ios: publicRelease.nullable(),
  googlePlay: publicRelease.nullable(),
});
