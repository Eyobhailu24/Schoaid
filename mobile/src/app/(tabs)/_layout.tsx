import { Tabs } from 'expo-router';
import { useLocale } from '../../lib/query/provider';
import { useColors } from '../../theme/provider';
export default function TabsLayout(){
 const {t}=useLocale();const colors=useColors();
 return <Tabs screenOptions={{headerStyle:{backgroundColor:colors.paper},headerTintColor:colors.ink,tabBarActiveTintColor:colors.brand,
   tabBarInactiveTintColor:colors.muted,tabBarStyle:{backgroundColor:colors.surface,borderTopColor:colors.line},tabBarIconStyle:{display:'none'},tabBarLabelStyle:{fontWeight:'700',fontSize:11},tabBarItemStyle:{justifyContent:'center'}}}>
  <Tabs.Screen name="index" options={{title:t.discover}}/><Tabs.Screen name="saved" options={{title:t.saved}}/>
  <Tabs.Screen name="applications" options={{title:t.applications}}/><Tabs.Screen name="guides" options={{title:t.guides}}/>
  <Tabs.Screen name="account" options={{title:t.account}}/>
 </Tabs>;
}
