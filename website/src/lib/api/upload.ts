import { api } from './client';

export async function uploadPrivate(file: File, purpose: 'payment_proof' | 'premium_review') {
  const upload = await api<{ id: string; url: string; headers: Record<string,string> }>('/uploads', {
    method:'POST', body:JSON.stringify({ purpose, mime:file.type, size:file.size }),
  });
  const response = await fetch(upload.url,{ method:'PUT', headers:upload.headers, body:file });
  if (!response.ok) throw new Error('The upload failed. Please try again.');
  return api<{ id: string }>(`/uploads/${upload.id}/finalize`, { method:'POST' });
}

export async function downloadPrivate(path: string) {
  const { url } = await api<{ url: string }>(path);
  window.location.assign(url);
}
