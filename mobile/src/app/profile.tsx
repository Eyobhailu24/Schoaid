import { workspaceMessages } from '../i18n/workspace';
import { useState } from 'react';
import { Text,View } from 'react-native';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Action,Card,Field,Loading,Screen,useStyles } from '../components/ui/elements';
import { api } from '../lib/api/client';
import { auth } from '../lib/api/auth';
import { useLocale } from '../lib/query/provider';
type Profile={locale:'en'|'am';timeZone:string;residence:string|null;education:string|null;citizenships:string[];
 targets:string[];fields:string[];tests:{code:string;score:number;takenOn:string|null}[];reminders:boolean};
export default function ProfilePage(){
 const styles=useStyles();const {locale,t}=useLocale();const user=auth.useSession().data?.user.id;const client=useQueryClient();
 const query=useQuery({queryKey:['account',user,'profile'],queryFn:()=>api<Profile>('/profile'),enabled:!!user});
 const [draft,setDraft]=useState<Profile>(),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const data=draft??query.data;const am=locale==='am';
 if(query.isPending)return <Screen><Loading/></Screen>;
 if(!data)return <Screen><Text style={styles.error}>{query.error?.message??t.signIn}</Text></Screen>;
 const change=(value:Partial<Profile>)=>setDraft({...data,...value});
 return <Screen><Card><Text style={styles.title}>{workspaceMessages[locale].studyProfile}</Text>
  <Text style={styles.body}>{workspaceMessages[locale].citizenshipsCountryCodes}</Text><Field placeholder="ET, KE" value={data.citizenships.join(', ')} autoCapitalize="characters"
   onChangeText={value=>change({citizenships:value.split(',').map(x=>x.trim().toUpperCase())})}/>
  <Text style={styles.body}>{workspaceMessages[locale].residenceCountryCode}</Text><Field placeholder="ET" maxLength={2} value={data.residence??''} autoCapitalize="characters" onChangeText={value=>change({residence:value.toUpperCase()||null})}/>
  <Text style={styles.body}>{workspaceMessages[locale].completedEducation}</Text><View style={styles.row}>
   {(['secondary','bachelor','master','doctorate'] as const).map(value=><Action key={value} label={value==='secondary'?(workspaceMessages[locale].secondary):t.degrees[value]} outline={data.education!==value} onPress={()=>change({education:value})}/>)}
  </View>
  <Text style={styles.body}>{workspaceMessages[locale].targetDegrees}</Text><View style={styles.row}>
   {(['bachelor','master','doctorate'] as const).map(value=><Action key={value} label={t.degrees[value]} outline={!data.targets.includes(value)}
    onPress={()=>change({targets:data.targets.includes(value)?data.targets.filter(x=>x!==value):[...data.targets,value]})}/>)}
  </View>
  <Field accessibilityLabel="Fields of study" placeholder={workspaceMessages[locale].fieldsOfStudySeparatedByCommas} value={data.fields.join(', ')} onChangeText={value=>change({fields:value.split(',').map(x=>x.trim())})}/>
  <Field accessibilityLabel="Time zone" placeholder="Africa/Addis_Ababa" value={data.timeZone} onChangeText={timeZone=>change({timeZone})}/>
  <Text style={styles.label}>{workspaceMessages[locale].englishTests}</Text>
  {data.tests.map((test,index)=><View key={index} style={{gap:8}}>
   <View style={styles.row}>{['IELTS','TOEFL','DUOLINGO','PTE','CAMBRIDGE'].map(code=><Action key={code} label={code} outline={test.code!==code} onPress={()=>change({tests:data.tests.map((item,i)=>i===index?{...item,code}:item)})}/>)}</View>
   <Field accessibilityLabel="Score" value={String(test.score)} keyboardType="decimal-pad" onChangeText={value=>change({tests:data.tests.map((item,i)=>i===index?{...item,score:Number(value)||0}:item)})}/>
   <Field accessibilityLabel="Test date" placeholder="YYYY-MM-DD" value={test.takenOn??''} onChangeText={value=>change({tests:data.tests.map((item,i)=>i===index?{...item,takenOn:value||null}:item)})}/>
   <Action label={t.remove} outline onPress={()=>change({tests:data.tests.filter((_,i)=>i!==index)})}/>
  </View>)}
  <Action label={workspaceMessages[locale].addTest} outline disabled={data.tests.length>=10} onPress={()=>change({tests:[...data.tests,{code:'IELTS',score:0,takenOn:null}]})}/>
  <Action label={(data.reminders?'✓ ':'')+(workspaceMessages[locale].deadlineUpdateEmails)} outline={!data.reminders} onPress={()=>change({reminders:!data.reminders})}/>
  <Action label={workspaceMessages[locale].saveProfile} disabled={busy} onPress={async()=>{
   setBusy(true);setNotice('');
   try{await api('/profile',{method:'PUT',body:JSON.stringify({...data,locale,citizenships:data.citizenships.filter(Boolean),fields:data.fields.filter(Boolean)})});
    await client.invalidateQueries({queryKey:['account',user,'profile']});setNotice(workspaceMessages[locale].saved);}
   catch(e){setNotice(e instanceof Error?e.message:t.error);}finally{setBusy(false);}
  }}/>
  {!!notice&&<Text accessibilityRole="alert" style={styles.body}>{notice}</Text>}
 </Card></Screen>;
}
