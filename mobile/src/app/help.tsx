import { useState } from 'react';
import { Linking,Text } from 'react-native';
import { useQuery,useMutation } from '@tanstack/react-query';
import { Action,Card,Field,Hero,Screen,useStyles } from '../components/ui/elements';
import { useLocale } from '../lib/query/provider';
import { api } from '../lib/api/client';
import { SITE_URL } from '../lib/api/auth';
type Article={slug:string;title:string;answer:string};
type Reply={answer:string;sources:{title:string;url:string}[]};
export default function Help(){
 const styles=useStyles();
 const {locale,t}=useLocale();const [question,setQuestion]=useState('');
 const articles=useQuery({queryKey:['help',locale],queryFn:({signal})=>api<Article[]>(`/help/articles?locale=${locale}`,{signal})});
 const ask=useMutation({mutationFn:()=>api<Reply>('/help/chat',{method:'POST',body:JSON.stringify({question:question.trim(),locale})})});
 return <Screen><Hero title={t.help}/><Card>
   <Field accessibilityLabel={t.question} placeholder={t.question} maxLength={400} value={question} onChangeText={setQuestion}/>
   <Action label={t.send} disabled={ask.isPending||question.trim().length<3} onPress={()=>ask.mutate()}/>
   {ask.error&&<Text accessibilityRole="alert" style={styles.error}>{ask.error.message}</Text>}
   {ask.data&&<><Text style={styles.body}>{ask.data.answer}</Text>{ask.data.sources.map(source=><Action key={source.url} label={source.title} outline
     onPress={()=>void Linking.openURL(new URL(source.url,SITE_URL).href).catch(()=>{})}/>)}</>}
 </Card>
 {articles.data?.map(article=><Card key={article.slug}><Text style={styles.label}>{article.title}</Text><Text style={styles.body}>{article.answer}</Text></Card>)}
 </Screen>;
}
