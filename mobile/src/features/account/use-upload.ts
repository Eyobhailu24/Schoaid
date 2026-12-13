import { useEffect, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import { api } from '../../lib/api/client';
import { common } from '../../i18n/common';
import { useLocale } from '../../lib/query/provider';
export function useUpload() {
  const { locale } = useLocale(),
    t = common[locale],
    active = useRef<{ task?: FileSystem.UploadTask; controller: AbortController } | null>(null),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [error, setError] = useState('');
  useEffect(
    () => () => {
      active.current?.controller.abort();
      void active.current?.task?.cancelAsync();
    },
    [],
  );
  async function upload(
    path: string,
    extra: Record<string, unknown>,
    teaching = false,
  ): Promise<string | undefined> {
    if (active.current) return;
    const operation = {
      controller: new AbortController(),
      task: undefined as FileSystem.UploadTask | undefined,
    };
    active.current = operation;
    setBusy(true);
    setError('');
    setProgress(0);
    let fileUri: string | undefined;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: teaching
          ? ['image/jpeg', 'image/png', 'application/pdf', 'video/mp4', 'video/webm']
          : ['image/jpeg', 'image/png', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || operation.controller.signal.aborted) return;
      const asset = picked.assets[0];
      fileUri = asset.uri;
      const mime = asset.mimeType ?? new File(asset.uri).type,
        size = asset.size ?? new File(asset.uri).size;
      if (!mime || !size || size > (mime.startsWith('video/') ? 104857600 : 10485760))
        throw new Error(t.upload + ' (10 MB / 100 MB)');
      const reservation = await api<{ id: string; url: string; headers: Record<string, string> }>(
        path,
        {
          method: 'POST',
          signal: operation.controller.signal,
          body: JSON.stringify({ ...extra, mime, size }),
        },
      );
      if (operation.controller.signal.aborted) return;
      operation.task = FileSystem.createUploadTask(
        reservation.url,
        asset.uri,
        {
          httpMethod: 'PUT',
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
          headers: reservation.headers,
        },
        (event) => {
          if (!operation.controller.signal.aborted)
            setProgress(event.totalBytesSent / Math.max(1, event.totalBytesExpectedToSend));
        },
      );
      const response = await operation.task.uploadAsync();
      if (operation.controller.signal.aborted) return;
      if (!response || response.status < 200 || response.status >= 300)
        throw new Error(t.serverError);
      await api(path + '/' + reservation.id + '/finalize', {
        method: 'POST',
        signal: operation.controller.signal,
      });
      return reservation.id;
    } catch (e) {
      if (!operation.controller.signal.aborted) {
        setError(e instanceof Error ? e.message : t.serverError);
        throw e;
      }
    } finally {
      if (fileUri) void FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {});
      if (active.current === operation) active.current = null;
      if (!operation.controller.signal.aborted) setBusy(false);
    }
  }
  return {
    upload,
    busy,
    progress,
    error,
    cancel: () => {
      active.current?.controller.abort();
      void active.current?.task?.cancelAsync();
      active.current = null;
      setBusy(false);
    },
  };
}
