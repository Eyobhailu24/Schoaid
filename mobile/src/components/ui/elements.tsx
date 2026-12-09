import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View,type TextInputProps } from 'react-native';
import { useEffect,useMemo,useRef,type ComponentRef,type ReactNode } from 'react';
import { useColors } from '../../theme/provider';

const createStyles=(colors:ReturnType<typeof useColors>)=>StyleSheet.create({
 screen:{flex:1,backgroundColor:colors.paper},stack:{gap:14,padding:18},card:{borderWidth:1,borderColor:'transparent',borderRadius:20,padding:16,gap:9,backgroundColor:colors.surface},
 hero:{backgroundColor:colors.hero,borderRadius:26,padding:24,gap:8},heroTitle:{fontSize:32,fontWeight:'800',color:colors.white},
 heroBody:{color:'#c6defc',fontSize:15,lineHeight:22},title:{fontSize:24,fontWeight:'800',color:colors.ink},label:{fontSize:17,fontWeight:'700',color:colors.ink},
 body:{fontSize:15,lineHeight:22,color:colors.muted},accent:{fontSize:14,fontWeight:'700',color:colors.brand},row:{flexDirection:'row',gap:8,flexWrap:'wrap',alignItems:'center'},
 error:{color:colors.danger,fontSize:14},field:{paddingHorizontal:15,paddingVertical:11,minHeight:48,backgroundColor:colors.surface,color:colors.ink,borderColor:colors.line,borderWidth:1,borderRadius:13,fontSize:16},
 button:{minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:15,paddingVertical:8,borderRadius:13,backgroundColor:colors.brand},
 outline:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.line},buttonText:{color:colors.onBrand,fontWeight:'700',fontSize:15},disabled:{opacity:.48},
});
export function useStyles(){const colors=useColors();return useMemo(()=>createStyles(colors),[colors]);}
export function Screen({children,scrollKey}:{children:ReactNode;scrollKey?:string|number}){
 const styles=useStyles(),scroll=useRef<ComponentRef<typeof ScrollView>>(null);
 useEffect(()=>{if(scrollKey!==undefined)scroll.current?.scrollTo({y:0,animated:false});},[scrollKey]);
 return <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={styles.stack} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export function Card({children}:{children:ReactNode}){const styles=useStyles();return <View style={styles.card}>{children}</View>;}
export function Action({label,onPress,outline,disabled}:{label:string;onPress:()=>void;outline?:boolean;disabled?:boolean}){const styles=useStyles();
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
   style={({pressed})=>[styles.button,outline&&styles.outline,(pressed||disabled)&&styles.disabled]}><Text style={[styles.buttonText,outline&&styles.accent]}>{label}</Text></Pressable>;
}
export function Field(props:TextInputProps){const colors=useColors();const styles=useStyles();return <TextInput placeholderTextColor={colors.muted} style={styles.field} {...props}/>;}
export function Loading(){const colors=useColors();return <ActivityIndicator accessibilityRole="progressbar" color={colors.brand}/>;}
export function Hero({title,body}:{title:string;body?:string}){const styles=useStyles();return <View style={styles.hero}><Text accessibilityRole="header" style={styles.heroTitle}>{title}</Text>{body&&<Text style={styles.heroBody}>{body}</Text>}</View>;}
