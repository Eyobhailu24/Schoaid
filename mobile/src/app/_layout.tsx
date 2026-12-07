import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { MobileProvider,useLocale } from '../lib/query/provider';
import { ThemeProvider,useColors,useTheme } from '../theme/provider';
const client=new QueryClient({defaultOptions:{queries:{staleTime:30_000,retry:1}}});
function Screens(){
 const {t}=useLocale();const colors=useColors();const {dark}=useTheme();
 return <><StatusBar style={dark?"light":"dark"}/><Stack screenOptions={{headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},contentStyle:{backgroundColor:colors.paper}}}>
   <Stack.Screen name="(tabs)" options={{headerShown:false}}/><Stack.Screen name="opportunity/[id]" options={{title:t.discover}}/>
   <Stack.Screen name="guide/[slug]" options={{title:t.guides}}/><Stack.Screen name="help" options={{title:t.help}}/>
 </Stack></>;
}
export default function Layout(){return <QueryClientProvider client={client}><ThemeProvider><MobileProvider><Screens/></MobileProvider></ThemeProvider></QueryClientProvider>;}
