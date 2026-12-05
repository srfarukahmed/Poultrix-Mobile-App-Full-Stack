import Constants from "expo-constants";
import {useState} from "react";
import {Linking,Pressable,Switch,View,useWindowDimensions} from "react-native";
import type {WorkspaceController} from "../../../app/WorkspaceController";
import {Text,useLocale} from "../../../app/providers/LocaleProvider";
import {config} from "../../../services/config";
import {AppearancePanel,Button,Card,Choices,Icon,Pill} from "../../../shared/ui";
export function SettingsScreen({C,db,exportData,go,pageTitle,reset,setDb,styles,user,lang,setLang,signOut}:Pick<WorkspaceController,"C"|"db"|"exportData"|"go"|"pageTitle"|"reset"|"setDb"|"styles"|"user"|"lang"|"setLang"|"signOut">){
  const {t}=useLocale(),{width}=useWindowDimensions();
  const [notificationsBusy,setNotificationsBusy]=useState(false),[auditOpen,setAuditOpen]=useState(false),[limit,setLimit]=useState(20);
  return <>
    {pageTitle("Settings","",<Button small danger secondary icon="log-out-outline" onPress={signOut}>Sign out</Button>)}
    <Card style={{padding:20,borderRadius:24}}><Pressable accessibilityRole="button" accessibilityLabel={t("Manage profile")} onPress={()=>go("Profile")} style={{flexDirection:"row",alignItems:"center",gap:14}}><View style={{width:48,height:48,borderRadius:17,backgroundColor:C.mint,alignItems:"center",justifyContent:"center"}}><Icon name="person-circle-outline" size={27}/></View><View style={{flex:1,minWidth:0}}><Text style={styles.h3}>{user.name}</Text><Text style={styles.small}>{user.role} account</Text></View><Icon name="chevron-forward" size={19}/></Pressable></Card>
    <View style={{flexDirection:width>=1050?"row":"column",gap:18,alignItems:"stretch"}}>
      <View style={{flex:1,minWidth:0}}>
        <AppearancePanel/>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:16}}><Icon name="language-outline"/><Text style={styles.h3}>Display language</Text></View><Choices options={[{value:"en",label:"English"},{value:"bn",label:"Bangla"}]} value={lang} onChange={setLang}/></Card>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:13}}><View style={{flex:1,gap:4}}><Text style={styles.h3}>Notifications</Text><Text style={styles.small}>In-app alerts</Text></View><Switch accessibilityLabel={t("Enable in-app notifications")} value={user.notifications!==false} disabled={notificationsBusy} trackColor={{false:C.line,true:C.green}} thumbColor={C.heroText} ios_backgroundColor={C.line} onValueChange={value=>{setNotificationsBusy(true);setDb({...db,users:db.users.map((row:any)=>row.id===user.id?{...row,notifications:value}:row)},()=>setNotificationsBusy(false));}}/></View></Card>
      </View>
      <View style={{flex:1,minWidth:0}}>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:18}}><Icon name="folder-open-outline"/><Text style={styles.h3}>Data & reports</Text></View><Button secondary icon="download-outline" onPress={()=>exportData()}>Export my data as PDF</Button><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:18,paddingTop:14,borderTopWidth:1,borderColor:C.line}}><Text style={styles.small}>Workspace</Text><Pill>{config.mode==="api"?"Server mode":"Demo mode"}</Pill></View></Card>
        {user.role==="Admin" && <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:16}}><Icon name="options-outline"/><Text style={styles.h3}>Administration</Text></View><Button secondary onPress={()=>go("categories")}>Manage categories</Button><View style={{marginTop:10}}><Button secondary onPress={()=>setAuditOpen(!auditOpen)}>Audit history</Button></View>{config.mode==="demo" && <View style={{marginTop:10}}><Button danger secondary onPress={reset}>Reset demo data</Button></View>}</Card>}
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:15}}><Icon name="information-circle-outline"/><Text style={styles.h3}>Poultrix</Text></View><View style={{flexDirection:"row",justifyContent:"space-between",paddingBottom:15,marginBottom:15,borderBottomWidth:1,borderColor:C.line}}><Text style={styles.small}>App version</Text><Text style={styles.body}>{Constants.expoConfig?.version || "2.2.0"}</Text></View><Pressable accessibilityRole="link" accessibilityLabel={t("Weather source: Open-Meteo")} onPress={()=>void Linking.openURL("https://open-meteo.com/")} style={{marginBottom:16}}><Text style={[styles.small,{color:C.green}]}>Weather source: Open-Meteo</Text></Pressable><Button danger secondary icon="log-out-outline" onPress={signOut}>Sign out</Button></Card>
      </View>
    </View>
    {user.role==="Admin" && auditOpen && <Card><Text style={[styles.h3,{marginBottom:14}]}>Audit history</Text>{db.audit.slice(0,limit).map((record:any)=><View key={record.id} style={{paddingVertical:14,borderBottomWidth:1,borderColor:C.line}}><Text style={styles.h3}>{record.name}</Text><Text style={styles.body}>{record.description}</Text><Text style={styles.small}>{db.users.find((row:any)=>row.id===record.owner)?.name} · {record.date}</Text></View>)}{db.audit.length>limit && <Button secondary onPress={()=>setLimit(limit+20)}>Load more</Button>}</Card>}
  </>;
}
