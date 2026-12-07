export function extractFields(text:string,title:string,url:string){
 const iso=(label:RegExp)=>{
  const passage=text.match(label)?.[0]??'';
  const direct=passage.match(/\b(20\d{2})-(0[1-9]|1[0-2])-([0-2]\d|3[01])\b/)?.[0];
  if(direct && new Date(direct+'T00:00:00Z').toISOString().slice(0,10)===direct)return direct;
  const written=passage.match(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/i)?.[0];
  if(!written)return null;
  const value=Date.parse(written+' 00:00:00 UTC');
  return Number.isFinite(value)?new Date(value).toISOString().slice(0,10):null;
 };
 return {
  title,officialUrl:url,
  deadline:iso(/(?:deadline|closing date|applications close)[\s\S]{0,100}/i),
  opensOn:iso(/(?:applications open|opening date|application period starts)[\s\S]{0,100}/i),
  eligibility:text.match(/(?:eligibility|who can apply|eligible applicants)[\s\S]{0,700}/i)?.[0]?.trim()??null,
  fundingDetails:text.match(/(?:scholarship covers|funding includes|tuition fee waiver)[\s\S]{0,500}/i)?.[0]?.trim()??null,
 };
}
