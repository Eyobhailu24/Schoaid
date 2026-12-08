import { sql } from 'drizzle-orm';
import { listPage,type ListQuery } from '../../routes/list.ts';
export function listContent(kind: 'guide' | 'help', query: ListQuery) {
    return listPage(sql `SELECT DISTINCT ON (slug,locale) slug||'~'||locale AS id,slug,locale,title,state,revision FROM (
  SELECT d.slug,d.locale,d.input->>'title' AS title,'draft' AS state,0 AS revision,0 AS priority FROM app.content_drafts d WHERE kind=${kind}
  UNION ALL SELECT a.slug,r.locale,r.title,r.state,r.revision,1 FROM app.help_articles a JOIN app.help_article_revisions r ON r.article_id=a.id WHERE ${kind}='help'
  UNION ALL SELECT g.slug,r.locale,r.title,CASE WHEN g.archived THEN 'archived' ELSE r.state END,r.revision,1 FROM app.guides g JOIN app.guide_revisions r ON r.guide_id=g.id WHERE ${kind}='guide'
 ) entries ORDER BY slug,locale,priority,revision DESC`, query, ['title', 'slug', 'locale', 'state'], ['title', 'slug'], 'state');
}
export function contentHistory(kind: 'guide' | 'help', slug: string, locale: string, query: ListQuery) {
    const source = kind === 'guide' ? sql `SELECT r.revision AS id,r.revision,r.title,r.state FROM app.guide_revisions r JOIN app.guides g ON g.id=r.guide_id WHERE g.slug=${slug} AND r.locale=${locale}` :
        sql `SELECT r.revision AS id,r.revision,r.title,r.state FROM app.help_article_revisions r JOIN app.help_articles a ON a.id=r.article_id WHERE a.slug=${slug} AND r.locale=${locale}`;
    return listPage(source, query, ['revision', 'title', 'state'], ['title'], 'state');
}
