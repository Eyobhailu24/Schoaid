import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { lightColors,darkColors } from './tokens';
type Mode='system'|'light'|'dark';
const ThemeContext=createContext<{mode:Mode;dark:boolean;setMode:(mode:Mode)=>void}>({mode:'system',dark:false,setMode:()=>{}});
export function ThemeProvider({children}:{children:ReactNode}){
 const system=useColorScheme();const [mode,setMode]=useState<Mode>('system');
 useEffect(()=>{void SecureStore.getItemAsync('schoaid-theme').then(value=>{if(value==='dark'||value==='light')setMode(value);}).catch(()=>{});},[]);
 const change=(value:Mode)=>{setMode(value);void SecureStore.setItemAsync('schoaid-theme',value).catch(()=>{});};
 return <ThemeContext.Provider value={{mode,dark:mode==='dark'||(mode==='system'&&system==='dark'),setMode:change}}>{children}</ThemeContext.Provider>;
}
export function useTheme(){return useContext(ThemeContext);}
export function useColors(){return useTheme().dark?darkColors:lightColors;}
