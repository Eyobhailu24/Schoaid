import { readBlob } from './storage.ts';
import { privateFile } from '../modules/uploads/service.ts';

export async function readReceipt(id: string) {
  const key = process.env.GOOGLE_VISION_API_KEY?.trim();
  if (!key) return { fields: null, reason: 'Image needs manual verification' };
  const file = await privateFile(id);
  if (!['image/jpeg','image/png'].includes(file.mime)) return { fields: null, reason: 'Image needs manual verification' };
  const bytes = await readBlob(file, file.size);
  const response = await fetch('https://vision.googleapis.com/v1/images:annotate', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(11000),
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
    body: JSON.stringify({ requests: [{ image: { content: bytes.toString('base64') },
      features: [{ type: 'DOCUMENT_TEXT_DETECTION' }], imageContext: { languageHints: ['en','am'] } }] }),
  });
  if (!response.ok) throw new Error(`OCR provider returned ${response.status}.`);
  const json = await response.json();
  if (json.responses?.[0]?.error) throw new Error('OCR could not process the document.');
  const text: string = json.responses?.[0]?.fullTextAnnotation?.text || '';
  const reference = text.match(/(?:transaction\s*(?:id|reference)|reference|receipt\s*(?:no|number))\s*[:#-]?\s*([A-Za-z0-9-]{6,35})/i)?.[1];
  const amount = text.match(/(?:ETB|birr)\s*([\d,.]+)/i)?.[1];
  const recipient = text.match(/(?:sent to|paid to|receiver|recipient|merchant)\s*[:#-]\s*([^\r\n]{2,70})/i)?.[1]?.trim();
  const time = text.match(/(?:date\s*(?:and|&)?\s*time|paid at|time|date)\s*[:#-]\s*([^\r\n]{4,45})/i)?.[1]?.trim();
  const confidence:unknown = json.responses?.[0]?.fullTextAnnotation?.pages?.[0]?.confidence;
  const fields={reference:reference??null,amount:amount??null,recipient:recipient??null,time:time??null,
    confidence:typeof confidence==='number'?confidence:null};
  return { fields,
    reason: reference && amount && (typeof confidence!=='number' || confidence>=0.85) ? 'Confirm extracted details against the merchant record' : 'Image may be blurry; match the reference or request a new receipt' };
}
