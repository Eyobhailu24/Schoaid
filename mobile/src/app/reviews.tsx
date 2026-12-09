import { PageNavigation } from '../components/ui/page-navigation';
import { usePagedList } from '../lib/query/use-paged-list';
import { workspaceMessages } from '../i18n/workspace';
import { useState } from 'react';
import { Text } from 'react-native';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Action,Card,Field,Screen,Loading,useStyles } from '../components/ui/elements';
import { api } from '../lib/api/client';
import { auth } from '../lib/api/auth';
import { useLocale } from '../lib/query/provider';
import type { Review } from '../lib/api/types';

export default function ReviewsPage(){
 const styles=useStyles();const {locale,t}=useLocale();const user=auth.useSession().data?.user.id;const am=locale==='am';
 const client=useQueryClient();
 const [kind,setKind]=useState<'document'|'essay'>('document'),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const query=usePagedList<Review>(['account',user,'reviews'],'/review-requests',!!user);
 const billing=useQuery({queryKey:['account',user,'billing'],queryFn:()=>api<{access:{active:boolean}}>('/billing?pageSize=1'),enabled:!!user});
 return <Screen scrollKey={query.page}>
  {billing.data?.access.active&&<Card><Text style={styles.title}>{t.reviews}</Text>
   <Action label={workspaceMessages[locale].document} outline={kind!=='document'} onPress={()=>setKind('document')}/>
   <Action label={workspaceMessages[locale].essay} outline={kind!=='essay'} onPress={()=>setKind('essay')}/>
   <Field accessibilityLabel={t.notes} placeholder={workspaceMessages[locale].whatShouldTheReviewerCheck} multiline maxLength={1500} value={notes} onChangeText={setNotes}/>
   <Action label={workspaceMessages[locale].chooseFileAndSubmit} disabled={busy} onPress={async()=>{
    if(busy)return;setBusy(true);setMessage('');
    try{
     const picked=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png','application/pdf'],copyToCacheDirectory:true});
     if(picked.canceled)return;
     const asset=picked.assets[0],file=new File(asset.uri);
     const size=asset.size??file.size;
     if(!size||size>10485760)throw new Error(workspaceMessages[locale].chooseAFileUnder10Mb);
     const upload=await api<{id:string;url:string;headers:Record<string,string>}>('/uploads',{method:'POST',body:JSON.stringify({purpose:'premium_review',mime:asset.mimeType,size})});
     const response=await fetch(upload.url,{method:'PUT',headers:upload.headers,body:await file.bytes()});
     if(!response.ok)throw new Error(t.error);
     await api('/uploads/'+upload.id+'/finalize',{method:'POST'});
     await api('/review-requests',{method:'POST',body:JSON.stringify({kind,notes,fileId:upload.id})});
     setNotes('');await Promise.all([client.invalidateQueries({queryKey:['account',user,'reviews']}),client.invalidateQueries({queryKey:['account',user,'reviews-preview']})]);query.setPage(1);setMessage(workspaceMessages[locale].submittedForReview);
    }catch(e){setMessage(e instanceof Error?e.message:t.error);}finally{setBusy(false);}
   }}/>
  </Card>}
  {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
  {query.isPending?<Loading/>:query.error?<Text style={styles.error}>{query.error.message}</Text>:query.data?.items.length?query.data.items.map(item=><Card key={item.id}>
   <Text style={styles.label}>{item.kind} · {item.status}</Text>{item.feedback&&<Text style={styles.body}>{item.feedback}</Text>}
  </Card>):<Text style={styles.body}>{t.empty}</Text>}
 <PageNavigation data={query.data} pending={query.isFetching} onPage={query.setPage}/></Screen>;
}
