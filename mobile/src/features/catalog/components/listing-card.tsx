import { router } from 'expo-router';
import { Pressable,Text,View } from 'react-native';
import type { Listing } from '../../../lib/api/types';
import { useLocale } from '../../../lib/query/provider';
import { useStyles } from '../../../components/ui/elements';

export function ListingCard({item}:{item:Listing}) {
 const styles=useStyles();
 const {locale,t}=useLocale(); const country=new Intl.DisplayNames(locale,{type:'region'}).of(item.country)??item.country;
 return <Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/opportunity/[id]',params:{id:item.id}})}
   style={({pressed})=>[styles.card,pressed&&styles.disabled]}>
   <View style={styles.row}><Text style={styles.accent}>{country}</Text><Text style={styles.body}>· {t.status[item.status]}</Text></View>
   <Text style={styles.label}>{item.title}</Text><Text style={styles.body} numberOfLines={2}>{item.summary}</Text>
   <Text style={styles.accent}>{t.funding[item.funding]}</Text>
 </Pressable>;
}
