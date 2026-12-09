import { seedPlatformGuidance } from '../src/modules/knowledge/seed.ts';
import { starterHelp } from './starter-help.ts';
import { sql } from 'drizzle-orm';
import { starterCatalog } from './starter-catalog.ts';
import { db,pool } from '../src/db/client.ts';
import { publishGuide } from '../src/modules/guides/service.ts';
import { publishHelp } from '../src/modules/help/service.ts';
import { seedDiscoverySources } from '../src/modules/discovery/service.ts';

const guides = [
 { slug:'prepare-your-application',level:'free',sources:[], locale:'en',title:'Prepare your scholarship application',steps:[
   {title:'Read the official requirements',instructions:'Check which applicants are eligible, what the scholarship covers, and whether a university application is required first.'},
   {title:'Build a document checklist',instructions:'Write down each document, who can issue it, and how long it takes. Check which records need certified translations.'},
   {title:'Save the submission receipt',instructions:'Submit on the official portal and keep a copy of the confirmation with your documents.'},
 ]},
 { slug:'prepare-your-application',level:'free',sources:[], locale:'am',title:'የስኮላርሺፕ ማመልከቻዎን ያዘጋጁ',steps:[
   {title:'ኦፊሴላዊ መስፈርቶቹን ያንብቡ',instructions:'ማን ማመልከት እንደሚችል፣ የሚሸፈነውን ወጪ እና የመጨረሻ ቀን ያረጋግጡ።'},
   {title:'የሰነዶች ዝርዝር ያዘጋጁ',instructions:'የሚፈለጉትን ሰነዶች እና ከየት እንደሚገኙ ይመዝግቡ።'},
   {title:'ማረጋገጫውን ያስቀምጡ',instructions:'ማመልከቻዎን በኦፊሴላዊው ገጽ ያስገቡና የማረጋገጫውን ቅጂ ያስቀምጡ።'},
 ]},
 { slug:'statement-of-purpose',level:'premium',sources:[],locale:'en',title:'Write a statement of purpose',steps:[
   {title:'Answer the prompt',field:'Statement of purpose',instructions:'List the questions in the provider’s prompt. Assign one sentence or paragraph to each. Check the word limit before drafting.',
     example:'I’m applying to [programme] to study [specific topic]. During [experience], I [action]. That led me to [next question or goal].'},
   {title:'Give specific evidence',field:'Relevant experience',instructions:'Choose one example. Explain your contribution and what you learned. Use your own facts and wording.',
     example:'In [course, work, or project], I was responsible for [task]. I used [method] to [outcome]. I now want to improve [skill].'},
   {title:'Explain why the programme fits',instructions:'Pick one course or research group you verified on the official site. Explain how it connects to your next step.'},
 ]},
 { slug:'statement-of-purpose',level:'premium',sources:[],locale:'am',title:'የዓላማ መግለጫ ይጻፉ',steps:[
   {title:'ለጥያቄው መልስ ይስጡ',field:'የዓላማ መግለጫ',instructions:'የቀረቡትን ጥያቄዎች ይዘርዝሩ። ከመጻፍዎ በፊት የቃላት ገደቡን ያረጋግጡ።',
     example:'በ[ፕሮግራም] ለመማር የምፈልገው [ርዕስ] ላይ ለመሥራት ነው። በ[ልምድ] ወቅት [የሠሩት] አድርጌአለሁ።'},
   {title:'ግልጽ ምሳሌ ይጠቀሙ',instructions:'ከልምድዎ አንድ ምሳሌ ይምረጡ። የራስዎን አስተዋጽኦ እና የተማሩትን ያብራሩ።'},
 ]},
] satisfies Parameters<typeof publishGuide>[0][];

try {
  await seedPlatformGuidance();
  await seedDiscoverySources();
  for (const [slug,title,answer,keywords,amTitle,amAnswer,amKeywords] of starterHelp) {
    await publishHelp({slug,title,answer,keywords,locale:'en'},undefined,true);
    await publishHelp({slug,title:amTitle,answer:amAnswer,keywords:amKeywords,locale:'am'},undefined,true);
  }
  for (const guide of guides) await publishGuide(guide,undefined,true);
  for(const item of starterCatalog){
    const [cycle]=(await db.execute<{id:string}>(sql`SELECT c.id FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id WHERE s.slug=${item.slug} AND c.cycle_key=${item.cycle}`)).rows;
    if(!cycle)continue;
    for(const locale of ['en','am'] as const){
      const copy=locale==='en'?item.en:item.am;
      if(!copy)continue;
      await publishGuide({slug:item.slug+'-application',cycleId:cycle.id,locale,level:'free',title:copy.title+(locale==='en'?' application guide':' · የማመልከቻ መመሪያ'),sources:[item.officialUrl],
       steps:[
        {title:locale==='en'?'Confirm your eligibility':'መስፈርቶቹን ያረጋግጡ',instructions:copy.eligibility,url:item.officialUrl},
        {title:locale==='en'?'Check funding and dates':'ድጋፉን እና ቀናትን ያረጋግጡ',instructions:copy.fundingDetails,url:item.officialUrl},
        {title:locale==='en'?'Prepare the requested documents':'የሚፈለጉትን ሰነዶች ያዘጋጁ',instructions:locale==='en'?'Read the current document list on the official page. Confirm file formats and translation requirements before uploading.':'በኦፊሴላዊው ገጽ የአሁኑን የሰነድ ዝርዝር ያንብቡ። ከመጫንዎ በፊት የፋይል ቅርጽ እና የትርጉም መስፈርቶችን ያረጋግጡ።',url:item.officialUrl},
        {title:locale==='en'?'Submit through the provider':'በአቅራቢው ገጽ ያስገቡ',instructions:locale==='en'?'Use the official application route. Review your answers and save the submission confirmation.':'ኦፊሴላዊውን የማመልከቻ መንገድ ይጠቀሙ። መልሶችዎን ይገምግሙና የማስገቢያ ማረጋገጫውን ያስቀምጡ።',url:item.officialUrl}
       ]},undefined,true);
    }
  }
  console.log('Seeded bilingual help and guides, plus official discovery sources.');
} finally { await pool.end(); }
