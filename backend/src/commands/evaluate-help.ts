import { destinationUrl } from '../modules/knowledge/destinations.ts';
import { seedPlatformGuidance } from '../modules/knowledge/seed.ts';
import { starterGuidance } from '../modules/knowledge/starter-guidance.ts';
import { randomUUID } from 'node:crypto';
import { answerHelp, indexHelp } from '../modules/help/service.ts';
import { db, pool } from '../db/client.ts';
import { sql } from 'drizzle-orm';

const examples: { locale: 'en' | 'am'; question: string; expected: string }[] = [
  { locale: 'en', question: 'How do I start a checklist?', expected: 'start-checklist' },
  { locale: 'en', question: 'Where are my saved scholarships?', expected: 'save-scholarship' },
  { locale: 'en', question: 'Where do I submit my official application?', expected: 'official-application' },
  { locale: 'en', question: 'How do I upload a Telebirr receipt?', expected: 'telebirr-receipt' },
  { locale: 'en', question: 'How do I request essay review feedback?', expected: 'premium-reviews' },
  { locale: 'am', question: 'የተግባር ዝርዝር እንዴት ልጀምር?', expected: 'start-checklist' },
  { locale: 'am', question: 'ያስቀመጥኳቸውን ስኮላርሺፖች የት አገኛለሁ?', expected: 'save-scholarship' },
  { locale: 'am', question: 'ኦፊሴላዊ ማመልከቻ የት አስገባለሁ?', expected: 'official-application' },
  { locale: 'am', question: 'የቴሌብር ደረሰኝ እንዴት አስገባለሁ?', expected: 'telebirr-receipt' },
  { locale: 'am', question: 'የድርሰት ግምገማ እንዴት እጠይቃለሁ?', expected: 'premium-reviews' },
  { locale: 'en', question: 'I forgot my password. How do I reset it?', expected: 'reset-password' },
  { locale: 'en', question: 'How can I contact customer support?', expected: 'contact-support' },
  { locale: 'en', question: 'Where is the refund policy?', expected: 'billing-refunds' },
  { locale: 'am', question: 'የይለፍ ቃሌን መቀየር እፈልጋለሁ', expected: 'reset-password' },
  { locale: 'am', question: 'ድጋፍን ለማነጋገር ግንኙነት', expected: 'contact-support' },
  { locale: 'am', question: 'የተመላሽ ፖሊሲ የት አለ?', expected: 'billing-refunds' },
  { locale: 'en', question: 'What is the weather on Jupiter?', expected: '' },
  { locale: 'am', question: 'የጁፒተር አየር ንብረት?', expected: '' },
];
try {
  await seedPlatformGuidance();
  // Explicit operator command: bring the published help index up to date first.
  const revisions = await db.execute<{ id: string }>(sql`SELECT id FROM app.help_article_revisions WHERE state='published'`);
  for (const revision of revisions.rows) await indexHelp(revision.id);
  for(const locale of ['en','am'] as const)for(const entry of starterGuidance.filter(item=>['about','password-change','account-details'].includes(item.key))){
    examples.push({locale,question:entry[locale][0],expected:entry.destination});
  }
  // This Amharic prompt asks to change a password, rather than recover a forgotten one.
  examples[13].expected='security';
  const targets:Record<string,string>={'start-checklist':'applications','save-scholarship':'saved','official-application':'applications','telebirr-receipt':'billing','premium-reviews':'reviews','reset-password':'password-reset','contact-support':'support'};
  let failed = 0;
  for (const [index, example] of examples.entries()) {
    const result = await answerHelp(example.question, example.locale, `help-evaluation:${randomUUID()}`, { generate: process.argv.includes('--generate') });
    const legacy=`/${example.locale}/help${example.expected?'?article='+encodeURIComponent(example.expected)+'#'+example.expected:''}`;
    const target=targets[example.expected]??example.expected;
    const destination=target==='billing-refunds'?`/${example.locale}/support`:destinationUrl(target as Parameters<typeof destinationUrl>[0],example.locale);
    const expected=example.expected?destination:`/${example.locale}/support`;
    const passed = result.sources.some(source => source.url === expected || source.url===legacy) && result.answer.length <= 2200 && result.sources.every(source => source.url.startsWith(`/${example.locale}`)&&!source.url.includes('/admin')&&!source.url.includes('://'));
    if (!passed) failed++;
    // Deliberately print case IDs and source links, not prompts, credentials, or model replies.
    console.log(JSON.stringify({ case: index + 1, locale: example.locale, passed, sources: result.sources.map(source => source.url) }));
  }
  console.log(`${examples.length - failed}/${examples.length} help checks passed (${process.argv.includes('--generate') ? 'provider generation enabled' : 'retrieval and fallback only'}).`);
  if (failed) process.exitCode = 1;
} finally { await pool.end(); }
