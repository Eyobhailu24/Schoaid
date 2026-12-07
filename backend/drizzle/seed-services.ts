import { sql } from 'drizzle-orm';
import { starterCatalog } from './starter-catalog.ts';
import { db,pool } from '../src/db/client.ts';
import { publishGuide } from '../src/modules/guides/service.ts';
import { publishHelp } from '../src/modules/help/service.ts';
import { seedDiscoverySources } from '../src/modules/discovery/service.ts';

const help = [
  ['start-checklist','How do I start a checklist?','Open a scholarship and select Start application. Your checklist appears under Applications. Select each task as you finish it.','checklist start application progress tasks',
    'የተግባር ዝርዝር እንዴት ልጀምር?','ስኮላርሺፑን ይክፈቱና ማመልከቻ ጀምር የሚለውን ይምረጡ። ዝርዝርዎን በማመልከቻዎች ውስጥ ያገኛሉ።','የተግባር ዝርዝር ማመልከቻ'],
  ['save-scholarship','Where are my saved scholarships?','Sign in, open a scholarship, and select Save. Open Saved from your dashboard to find it again.','saved save bookmarks scholarship dashboard',
    'ያስቀመጥኳቸውን ስኮላርሺፖች የት አገኛለሁ?','ይግቡ፣ ስኮላርሺፑን ይክፈቱና ያስቀምጡ። ከዳሽቦርድዎ የተቀመጡ የሚለውን ይክፈቱ።','ስኮላርሺፕ አስቀምጥ ዳሽቦርድ'],
  ['official-application','Where do I submit my application?','Use Official application on the scholarship page to open the provider’s portal. Submit your application there and save the confirmation.','submit application official provider apply',
    'ማመልከቻዬን የት አስገባለሁ?','የስኮላርሺፑን ገጽ ከፍተው ኦፊሴላዊ ማመልከቻ የሚለውን ይምረጡ። ማመልከቻዎን በአቅራቢው ገጽ ያስገቡ።','ኦፊሴላዊ ማመልከቻ አስገባ'],
  ['telebirr-receipt','How do I submit a Telebirr receipt?','Open Billing, choose Submit Telebirr proof, and send the displayed amount to the listed recipient. Add the transaction reference or a clear receipt. Check Billing for the decision.','telebirr receipt payment transaction reference proof screenshot billing',
    'የቴሌብር ደረሰኝ እንዴት አስገባለሁ?','ክፍያ የሚለውን ይክፈቱ። የቴሌብር ደረሰኝ ማስገቢያውን ይምረጡና የግብይት ቁጥርዎን ወይም ግልጽ ደረሰኝ ያስገቡ።','ቴሌብር ደረሰኝ ግብይት ክፍያ'],
  ['premium-reviews','How do I request feedback?','With active Premium access, open Document & essay reviews from the dashboard. Choose the review type, upload the document, and say what you want checked. Return to the same page for the feedback.','premium essay document review feedback upload template',
    'አስተያየት እንዴት እጠይቃለሁ?','ንቁ ፕሪሚየም መዳረሻ ካለዎት ከዳሽቦርድዎ የሰነድና የድርሰት ግምገማ ይክፈቱ። ዓይነቱን ይምረጡ፣ ፋይሉን ይጫኑ፣ የሚፈልጉትን ያስረዱ።','ፕሪሚየም ሰነድ ድርሰት ግምገማ'],
] as const;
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
  await seedDiscoverySources();
  for (const [slug,title,answer,keywords,amTitle,amAnswer,amKeywords] of help) {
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
