import { PageNavigation } from '../components/ui/page-navigation';
import { usePagedList } from '../lib/query/use-paged-list';
import { useState } from 'react';
import { Linking,Text } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Action,Card,Field,Hero,Loading,Screen,useStyles } from '../components/ui/elements';
import { useLocale } from '../lib/query/provider';
import { api } from '../lib/api/client';
import { SITE_URL } from '../lib/api/auth';
type Article={slug:string;title:string;answer:string};
type Reply={answer:string;sources:{title:string;url:string}[]};
export default function Help(){
 const styles=useStyles();
 const {locale,t}=useLocale();const [question,setQuestion]=useState('');
 const articles=usePagedList<Article>(['help',locale],`/help/articles?locale=${locale}`);
 const ask=useMutation({mutationFn:()=>api<Reply>('/help/chat',{method:'POST',body:JSON.stringify({question:question.trim(),locale})})});
 return <Screen scrollKey={articles.page}><Hero title={t.help}/><Card>
   <Field accessibilityLabel={t.question} placeholder={t.question} maxLength={400} value={question} onChangeText={setQuestion}/>
   <Action label={t.send} disabled={ask.isPending||question.trim().length<3} onPress={()=>ask.mutate()}/>
   {ask.error&&<Text accessibilityRole="alert" style={styles.error}>{ask.error.message}</Text>}
   {ask.data&&<><Text style={styles.body}>{ask.data.answer}</Text>{ask.data.sources.map(source=><Action key={source.url} label={source.title} outline
     onPress={()=>void Linking.openURL(new URL(source.url,SITE_URL).href).catch(()=>{})}/>)}</>}
 </Card>
 {articles.isPending?<Loading/>:articles.isError?<Action label={t.error} onPress={()=>void articles.refetch()}/>:articles.data.items.length?articles.data.items.map(article=><Card key={article.slug}><Text style={styles.label}>{article.title}</Text><Text style={styles.body}>{article.answer}</Text></Card>):<Text style={styles.body}>{t.empty}</Text>}
 <PageNavigation data={articles.data} pending={articles.isFetching} onPage={articles.setPage}/></Screen>;
}
