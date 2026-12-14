export type AppRelease = {
  id: string;
  version: string;
  publishedAt: string;
  size: number;
  sha256: string;
  installUrl: string | null;
};
export type Releases = {
  android: AppRelease | null;
  ios: AppRelease | null;
  googlePlay: AppRelease | null;
};
