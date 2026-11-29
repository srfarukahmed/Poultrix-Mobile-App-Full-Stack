import {useState} from "react";
import {Pressable,View,useWindowDimensions} from "react-native";
import {AppImage as Image} from "../../../shared/media/AppImage";
import {Text,useLocale} from "../../../app/providers/LocaleProvider";
import type {WorkspaceController} from "../../../app/WorkspaceController";
import {api} from "../../../services/api";
import {config} from "../../../services/config";
import {GoogleButton} from "../../auth/components/GoogleButton";
import {AppearancePanel,Button,Card,Choices,Field,Icon,Pill,useVisuals} from "../../../shared/ui";
export function ProfileScreen({db,draft,lang,notify,pageTitle,pendingRequest,pickPhoto,setApiError,setDb,setDraft,setLang,setPending,setToast,signOut,styles,user,refreshWorkspace}:Pick<WorkspaceController,"db"|"draft"|"lang"|"notify"|"pageTitle"|"pendingRequest"|"pickPhoto"|"setApiError"|"setDb"|"setDraft"|"setLang"|"setPending"|"setToast"|"signOut"|"styles"|"user"|"refreshWorkspace">){
  const {C}=useVisuals(),{t}=useLocale(),{width}=useWindowDimensions();
  const [editing,setEditing]=useState(false),[security,setSecurity]=useState(false),[googleLink,setGoogleLink]=useState(false),[saving,setSaving]=useState(false);
  const vals=draft.profile || user;
  const update=()=>{
    if(!vals.name?.trim() || !/^\S+@\S+\.\S+$/.test(vals.email)){notify("Enter a name and valid email.");return;}
    if(db.users.some((x:any)=>x.id!==user.id && x.email.toLowerCase()===vals.email.toLowerCase())){notify("Email already in use.");return;}
    setSaving(true);
    setDb({...db,users:db.users.map((x:any)=>x.id===user.id?{...x,name:vals.name.trim(),email:vals.email.trim().toLowerCase(),phone:vals.phone,address:vals.address,business:vals.business,photo:vals.photo}:x)},(saved,error)=>{
      setSaving(false);
      if(saved){setDraft(old=>({...old,profile:undefined}));setEditing(false);notify("Profile updated");}
      else notify(error || "Profile could not be saved. Please try again.");
    });
  };
  const changePassword=async()=>{
    if(!draft.currentPassword || !draft.newPassword || draft.newPassword.length<8){notify("Check current password; new password needs 8 characters.");return;}
    if(config.mode==="demo"){
      if(draft.currentPassword!==user.password){notify("Check current password; new password needs 8 characters.");return;}
      setDb({...db,users:db.users.map((x:any)=>x.id===user.id?{...x,password:draft.newPassword}:x)});
      setDraft(old=>({...old,currentPassword:"",newPassword:""}));notify("Demo password changed");return;
    }
    if(pendingRequest.current)return;
    pendingRequest.current=true;setPending(true);
    try{await api.changePassword(draft.currentPassword,draft.newPassword);setDraft(old=>({...old,currentPassword:"",newPassword:""}));setToast("Changes saved");signOut();}
    catch(error){setApiError(error instanceof Error?error.message:"Unable to update password.");}
    finally{pendingRequest.current=false;setPending(false);}
  };
  const info=(icon:string,label:string,value?:string)=> <View key={label} style={{flexDirection:"row",alignItems:"center",gap:13,paddingVertical:14,borderBottomWidth:1,borderColor:C.line}}><View style={{backgroundColor:C.mint,width:38,height:38,borderRadius:13,alignItems:"center",justifyContent:"center"}}><Icon name={icon} size={18}/></View><View style={{flex:1,minWidth:0}}><Text style={styles.small}>{label}</Text><Text style={[styles.body,{fontWeight:"600",marginTop:2}]}>{value || "Not added"}</Text></View></View>;
  return <>
    {pageTitle("Profile","",<Button small danger secondary icon="log-out-outline" onPress={signOut}>Sign out</Button>)}
    <View style={{backgroundColor:C.hero,borderRadius:26,padding:22,marginBottom:20,overflow:"hidden"}}>
      <View pointerEvents="none" style={{position:"absolute",right:-40,top:-65,width:210,height:210,borderRadius:110,backgroundColor:C.heroAccent,opacity:.09}}/>
      <View style={{flexDirection:"row",alignItems:"center",gap:16}}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Change profile photo")} onPress={()=>{setEditing(true);void pickPhoto((photo:string)=>setDraft(old=>({...old,profile:{...(old.profile || user),photo}})));}} style={{width:76,height:76,borderRadius:25,borderWidth:2,borderColor:C.heroAccent,backgroundColor:C.heroAccent,alignItems:"center",justifyContent:"center"}}>
          {vals.photo?<Image source={{uri:vals.photo}} style={{width:72,height:72,borderRadius:23}}/>:<Icon name="person-outline" size={34} color={C.hero}/>}
          <View style={{position:"absolute",right:-3,bottom:-3,width:27,height:27,borderRadius:10,backgroundColor:C.white,alignItems:"center",justifyContent:"center"}}><Icon name="camera-outline" size={15}/></View>
        </Pressable>
        <View style={{flex:1,minWidth:0,gap:4}}><Text style={{fontSize:22,fontWeight:"800",color:C.heroText}}>{user.name}</Text><Text style={{color:C.heroMuted,fontSize:12}} numberOfLines={1}>{user.email}</Text><Text style={{color:C.heroAccent,fontSize:11,fontWeight:"700",marginTop:5}}>{user.role} account</Text></View>
      </View>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10,marginTop:20,paddingTop:16,borderTopWidth:1,borderColor:C.heroMuted+"33"}}><View style={{flexDirection:"row",alignItems:"center",gap:7,flex:1}}><Icon name="shield-checkmark-outline" size={17} color={C.heroAccent}/><Text style={{fontSize:11,color:C.heroText}}>{user.verification==="Verified"?"Business identity reviewed":"Identity review pending"}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t("Edit profile")} onPress={()=>setEditing(!editing)} style={{paddingHorizontal:13,paddingVertical:10,borderRadius:12,backgroundColor:C.heroAccent}}><Text style={{fontSize:12,fontWeight:"700",color:C.hero}}>Edit profile</Text></Pressable></View>
    </View>
    <View style={{flexDirection:width>=1050?"row":"column",gap:18,alignItems:"stretch"}}>
      <View style={{flex:1,minWidth:0}}>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:8}}><Icon name="person-circle-outline"/><Text style={styles.h3}>Account details</Text></View>
          {editing?<>
            {[["name","Full name"],["email","Email address"],["phone","Phone number"],["address","Address / default delivery address"],["business","Business / farm introduction"]].map(([key,label])=><Field key={key} label={label} value={vals[key]} multiline={key==="address" || key==="business"} onChange={(value:string)=>setDraft(old=>({...old,profile:{...(old.profile || user),[key]:value}}))}/>)}
            <Button disabled={saving} onPress={update}>{saving?"Saving…":"Save profile"}</Button><View style={{marginTop:9}}><Button secondary onPress={()=>{setDraft(old=>({...old,profile:undefined}));setEditing(false);}}>Cancel</Button></View>
          </>:<>{info("mail-outline","Email address",user.email)}{info("call-outline","Phone number",user.phone)}{info("location-outline","Address / default delivery address",user.address)}{info("business-outline","Business / farm introduction",user.business)}</>}
        </Card>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:16}}><Icon name="shield-checkmark-outline"/><Text style={styles.h3}>Security</Text></View>
          {user.signInMethod!=="google" && <><Button secondary icon="lock-closed-outline" onPress={()=>{setSecurity(!security);setGoogleLink(false);}}>Change password</Button>{security && <View style={{marginTop:16}}><Field label="Current password" secure value={draft.currentPassword} onChange={(v:string)=>setDraft(old=>({...old,currentPassword:v}))}/><Field label="New password" secure value={draft.newPassword} onChange={(v:string)=>setDraft(old=>({...old,newPassword:v}))}/><Button secondary onPress={()=>void changePassword()}>Update password</Button></View>}</>}
          {config.mode==="api" && <View style={{marginTop:user.signInMethod==="google"?0:12}}>{user.googleConnected?<View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={styles.body}>Google sign-in</Text><Pill>Connected</Pill></View>:<><Button secondary icon="link-outline" onPress={()=>{setGoogleLink(!googleLink);setSecurity(false);}}>Connect Google</Button>{googleLink && <View style={{marginTop:16}}><Field label="Current password" secure value={draft.googlePassword || ""} onChange={(v:string)=>setDraft(old=>({...old,googlePassword:v}))}/><GoogleButton disabled={!draft.googlePassword} onError={notify} onProof={async proof=>{await api.linkGoogle({...proof,currentPassword:draft.googlePassword});await refreshWorkspace();setDraft(old=>({...old,googlePassword:""}));setGoogleLink(false);notify("Google account connected");}}/></View>}</>}</View>}
        </Card>
      </View>
      <View style={{flex:1,minWidth:0}}>
        <AppearancePanel/>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:16}}><Icon name="language-outline"/><Text style={styles.h3}>Display language</Text></View><Choices options={[{value:"en",label:"English"},{value:"bn",label:"Bangla"}]} value={lang} onChange={setLang}/></Card>
        <Card><View style={{flexDirection:"row",alignItems:"center",gap:10,marginBottom:15}}><Icon name="log-out-outline" color={C.red}/><Text style={styles.h3}>Session</Text></View><Text style={[styles.small,{marginBottom:14}]}>{user.email}</Text><Button danger secondary onPress={signOut}>Sign out</Button></Card>
      </View>
    </View>
  </>;
}

