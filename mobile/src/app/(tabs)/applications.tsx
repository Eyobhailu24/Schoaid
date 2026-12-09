import { PageNavigation } from '../../components/ui/page-navigation';
import { usePagedList } from '../../lib/query/use-paged-list';
import { ApplicationDetails } from '../../features/applications/components/application-details';
import { useState } from 'react';
import { router,useLocalSearchParams } from 'expo-router';
import { Linking,Switch,Text,View } from 'react-native';
import { useMutation,useQueryClient } from '@tanstack/react-query';
import { Action,Card,Loading,Screen,useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import type { Application } from '../../lib/api/types';
export default function Applications(){
 const styles=useStyles();
 const params=useLocalSearchParams<{application?:string}>();
 const application=typeof params.application==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(params.application)?params.application:undefined;
 const {locale,t}=useLocale();const session=auth.useSession();const user=session.data?.user.id;const [notice,setNotice]=useState('');
 const client=useQueryClient();
 const refresh=()=>client.invalidateQueries({queryKey:['account',user,'applications']});
 const list=usePagedList<Application>(['account',user,'applications',locale,application],`/applications?locale=${locale}${application?'&application='+application:''}`,!!user);
 const update=useMutation({mutationFn:({application,task,complete}:{application:string;task:string;complete:boolean})=>
  api(`/applications/${application}/tasks/${task}`,{method:'PATCH',body:JSON.stringify({complete})}),
  onSuccess:refresh,onError:error=>setNotice(error.message)});
 if(session.isPending)return <Screen><Loading/></Screen>;
 if(!user)return <Screen><Action label={t.signIn} onPress={()=>router.navigate('/account')}/></Screen>;
 return <Screen scrollKey={list.page}>{application&&<Action label={t.applications} outline onPress={()=>router.setParams({application:undefined})}/>}{notice&&<Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}{list.isPending?<Loading/>:
   list.isError?<Action label={t.error} onPress={()=>void list.refetch()}/>:list.data.items.length===0?<Text style={styles.body}>{t.empty}</Text>:
   list.data.items.map(item=><Card key={item.id}><Text style={styles.title}>{item.title}</Text>
     {item.tasks.map(task=><View key={task.id} style={styles.row}><Text style={[styles.body,{flex:1}]}>{task.title}</Text>
       <Switch accessibilityLabel={task.title} disabled={update.isPending} value={task.complete} onValueChange={complete=>update.mutate({application:item.id,task:task.id,complete})}/></View>)}
     <ApplicationDetails id={item.id} notes={item.notes} status={item.status} onSaved={()=>void refresh()}/>
     <Action label={t.open} outline onPress={()=>void Linking.openURL(item.officialUrl).catch(()=>setNotice(t.error))}/></Card>)}<PageNavigation data={list.data} pending={list.isFetching} onPage={list.setPage}/></Screen>;
}
