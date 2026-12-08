import { randomUUID } from 'node:crypto';

export function createCode(kind:'role'|'tpl'|'plan'|'price') {
  return `${kind}_${randomUUID().replaceAll('-','')}`;
}

export function createSlug(title:string) {
  const stem=title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'')||'item';
  return `${stem}-${randomUUID().replaceAll('-','')}`;
}
