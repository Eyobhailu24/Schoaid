'use client';
import { useRef } from 'react';
export function TeachingVideo({
  src,
  title,
  onExpired,
}: {
  src: string;
  title: string;
  onExpired: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null),
    position = useRef(0);
  return (
    <video
      ref={video}
      className="max-h-[65vh] w-full rounded-xl bg-background"
      src={src}
      controls
      preload="metadata"
      aria-label={title}
      onTimeUpdate={() => {
        position.current = video.current?.currentTime ?? 0;
      }}
      onLoadedMetadata={() => {
        if (video.current && position.current)
          video.current.currentTime = position.current;
      }}
      onError={onExpired}
    />
  );
}
export function TeachingImage({
  src,
  alt,
  annotations = [],
}: {
  src: string;
  alt: string;
  annotations?: {
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
}) {
  return (
    <figure className="grid gap-3">
      <div className="relative w-fit max-w-full self-start">
        <img
          src={src}
          alt={alt}
          className="block h-auto max-w-full rounded-xl"
        />
        {annotations.map((a, i) => (
          <div
            key={i}
            aria-hidden="true"
            className="pointer-events-none absolute rounded border-2 border-primary bg-primary/10"
            style={{
              left: a.x + '%',
              top: a.y + '%',
              width: a.width + '%',
              height: a.height + '%',
            }}
          >
            <span className="absolute -top-3 left-0 rounded bg-primary px-1.5 text-xs text-primary-foreground">
              {i + 1}
            </span>
          </div>
        ))}
      </div>
      {!!annotations.length && (
        <ol className="list-inside list-decimal space-y-2 text-sm">
          {annotations.map((a, i) => (
            <li key={i}>{a.label}</li>
          ))}
        </ol>
      )}
    </figure>
  );
}
