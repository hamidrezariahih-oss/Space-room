import React from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import '@livekit/components-styles';
import './style.css';

const supabaseUrl=import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey=import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase=supabaseUrl&&supabaseAnonKey?createClient(supabaseUrl,supabaseAnonKey):null;
const inviteRoomId=new URLSearchParams(window.location.search).get('room');

function App(){
 const [lang,setLang]=React.useState('fa'),[session,setSession]=React.useState(null),[profile,setProfile]=React.useState(null);
 const [email,setEmail]=React.useState(''),[password,setPassword]=React.useState(''),[displayName,setDisplayName]=React.useState('');
 const [notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false),[rooms,setRooms]=React.useState([]),[roomName,setRoomName]=React.useState('');
 const [activeRoom,setActiveRoom]=React.useState(null),[meeting,setMeeting]=React.useState(null),[adminUsers,setAdminUsers]=React.useState([]),[inviteAttempted,setInviteAttempted]=React.useState(false);
 const fa=lang==='fa',t=(faText,enText)=>fa?faText:enText;
 const say=(faText,enText)=>setNotice(t(faText,enText));
 const loadProfile=React.useCallback(async(user)=>{
  if(!supabase||!user){setProfile(null);return false;}
  const {data,error}=await supabase.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(error){setProfile(null);setNotice('خطا در دریافت اطلاعات حساب: '+error.message);return false;}
  if(!data){setProfile(null);setNotice('حساب وارد شده اما پروفایل آن در پایگاه داده پیدا نشد.');return false;}
  setProfile(data);
  return true;
 },[]);
 const loadRooms=React.useCallback(async()=>{
  if(!supabase)return;
  const {data,error}=await supabase.from('rooms').select('id,name,created_at,created_by').eq('is_active',true).order('created_at',{ascending:false});
  if(error)setNotice(error.message);else setRooms(data||[]);
 },[]);
 React.useEffect(()=>{
  if(!supabase)return;
  let mounted=true;
  supabase.auth.getSession().then(async({data,error})=>{
   if(!mounted)return;
   if(error){setNotice(error.message);return;}
   setSession(data.session);
   if(data.session)await loadProfile(data.session.user);
  });
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{
   if(!mounted)return;
   setSession(s);
   if(!s){setProfile(null);setRooms([]);setActiveRoom(null);setMeeting(null);}
  });
  return()=>subscription.unsubscribe();
 },[loadProfile]);
 React.useEffect(()=>{if(profile?.approval_status==='approved')loadRooms();},[profile,loadRooms]);
 const signIn=async e=>{
  e.preventDefault();
  if(!supabase){say('تنظیمات اتصال Supabase تکمیل نشده است.','Supabase environment variables are not configured.');return;}
  setBusy(true);setNotice('');
  try{
   const {data,error}=await supabase.auth.signInWithPassword({email,password});
   if(error)throw error;
   if(data.user){
    await loadProfile(data.user);
    const {data:profileData,error:profileError}=await supabase.from('profiles').select('*').eq('id',data.user.id).maybeSingle();
    if(profileError)throw new Error('خطا در دریافت پروفایل پس از ورود: '+profileError.message);
    if(!profileData)throw new Error('ورود موفق بود، اما پروفایل این حساب در جدول profiles پیدا نشد.');
    setProfile(profileData);
   }
  }catch(error){setProfile(null);setNotice(error.message||'خطا در ورود به حساب.');}
  finally{setBusy(false);}
 };
 const signUp=async e=>{e.preventDefault();if(!supabase){say('اتصال Supabase تنظیم نشده است.','Supabase is not configured.');return;}setBusy(true);const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:displayName},emailRedirectTo:window.location.origin}});if(error)setNotice(error.message);else if(data.session){await loadProfile(data.user);say('حساب ساخته شد؛ وضعیت درخواست را بررسی کن.','Account created. Check your approval status.');}else say('ایمیل تأیید ارسال شد. پس از تأیید ایمیل، وضعیت حساب در انتظار بررسی مدیر خواهد بود.','Confirmation email sent. Your account will await administrator approval.');setBusy(false);};
 const signOut=async()=>{await supabase?.auth.signOut();};
 const createRoom=async e=>{e.preventDefault();if(!roomName.trim()||!profile)return;setBusy(true);const {data,error}=await supabase.from('rooms').insert({name:roomName.trim(),created_by:profile.id}).select().single();if(error)setNotice(error.message);else{setRoomName('');setRooms(v=>[data,...v]);say('اتاق ساخته شد.','Room created.');}setBusy(false);};
 const shareRoom=async room=>{const url=window.location.origin+window.location.pathname+'?room='+encodeURIComponent(room.id);try{if(navigator.share){await navigator.share({title:'SPACE ROOM · '+room.name,text:t('دعوت به جلسه در SPACE ROOM','Join my SPACE ROOM meeting'),url});}else{await navigator.clipboard.writeText(url);say('لینک دعوت کپی شد.','Invitation link copied.');}}catch(error){if(error?.name!=='AbortError')setNotice(t('کپی لینک انجام نشد.','Could not copy the invitation link.'));}};
 const joinRoom=async room=>{
  setBusy(true);setNotice('');
  try{
   const {data:{session:s}}=await supabase.auth.getSession();
   const res=await fetch(`${supabaseUrl}/functions/v1/livekit-token`,{method:'POST',headers:{'content-type':'application/json',apikey:supabaseAnonKey,authorization:'Bearer '+s.access_token},body:JSON.stringify({roomId:room.id})});
   const payload=await res.json();
   if(!res.ok)throw new Error(payload.error||'Unable to join room');
   setActiveRoom(room);setMeeting({room,serverUrl:payload.serverUrl,token:payload.token});
  }catch(e){setNotice(e.message);}finally{setBusy(false);}
 };
 React.useEffect(()=>{if(profile?.approval_status==='approved'&&inviteRoomId&&rooms.length&&!meeting&&!activeRoom&&!inviteAttempted){const invited=rooms.find(room=>room.id===inviteRoomId);if(invited){setInviteAttempted(true);joinRoom(invited);}}},[profile,rooms,meeting,activeRoom,inviteAttempted]);
 React.useEffect(()=>{ if(!meeting||!activeRoom)return; let stopped=false; const ping=async()=>{ try{ const {data:{session:s}}=await supabase.auth.getSession(); if(!s||stopped)return; const response=await fetch(`${supabaseUrl}/functions/v1/seat-heartbeat`,{method:'POST',headers:{'content-type':'application/json',apikey:supabaseAnonKey,authorization:'Bearer '+s.access_token},body:JSON.stringify({roomId:activeRoom.id})}); if(!response.ok&&response.status===409)setNotice(t('ظرفیت جلسه پر شده است.','Meeting capacity is full.')); }catch{} }; const timer=setInterval(ping,45000); return()=>{stopped=true;clearInterval(timer);}; },[meeting,activeRoom]);
 const leaveMeeting=async()=>{setMeeting(null);if(activeRoom){await supabase.rpc('release_room_seat',{p_room:activeRoom.id});setActiveRoom(null);}};
 const openAdmin=async()=>{const {data,error}=await supabase.from('profiles').select('id,display_name,role,approval_status,created_at').order('created_at',{ascending:false});if(error)setNotice(error.message);else setAdminUsers(data||[]);};
 const updateMember=async(id,patch)=>{const {error}=await supabase.from('profiles').update(patch).eq('id',id);if(error)setNotice(error.message);else openAdmin();};
 if(meeting)return <div className="meetingShell"><header className="meetingHead"><b>SPACE ROOM · {meeting.room.name}</b><button className="danger" onClick={leaveMeeting}>{t('خروج از جلسه','Leave meeting')}</button></header><LiveKitRoom serverUrl={meeting.serverUrl} token={meeting.token} connect={true} video audio onDisconnected={leaveMeeting}><VideoConference /></LiveKitRoom></div>;
 return <main className="shell">
  <header><a className="brand" href="#"><span className="planet">✦</span><span>SPACE <b>ROOM</b><small>{t('فضایی برای ارتباط','A space to connect')}</small></span></a><div className="tools"><button className="ghost" onClick={()=>setLang(fa?'en':'fa')}>{fa?'EN':'فا'}</button><button className="ghost" onClick={()=>document.body.classList.toggle('light')}>◐</button></div></header>
  <section className="hero"><div className="eyebrow">{t('اتاق ملاقات آنلاین شما','YOUR PRIVATE MEETING SPACE')}</div><h1>{t('ارتباطی فراتر از فاصله‌ها','Meet beyond the distance.')}</h1><p>{t('جلسه‌های تصویری، گفتگو و همکاری در فضایی امن و ساده.','Video meetings, conversation and collaboration in one calm, secure space.')}</p>
  {!session?<div className="auth card"><h2>{t('ورود به فضای خودت','Welcome to SPACE ROOM')}</h2><form onSubmit={signIn}><label>{t('ایمیل','Email')}<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label><label>{t('گذرواژه','Password')}<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label><button className="primary" disabled={busy}>{busy?t('لطفاً صبر کنید…','Please wait…'):t('ورود','Sign in')}</button></form><details className="signup"><summary>{t('ساخت حساب کاربری جدید','Create a new account')}</summary><form onSubmit={signUp}><label>{t('نام نمایشی','Display name')}<input required value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label>{t('ایمیل','Email')}<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>{t('گذرواژه','Password')}<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{t('ثبت‌نام','Sign up')}</button></form></details>{notice&&<p className="notice">{notice}</p>}</div>:
  <div className="workspace">
   <div className="welcome card"><div><h2>{t('خوش آمدی','Welcome')}{profile?.display_name?'، '+profile.display_name:''}</h2><p>{session.user.email}</p></div><button className="ghost" onClick={signOut}>{t('خروج','Sign out')}</button></div>
   {profile?.approval_status!=='approved'?<div className="card pending"><h2>{t('حساب در انتظار تأیید','Account awaiting approval')}</h2><p>{t('درخواست عضویت ثبت شده است. پس از تأیید مدیر امکان ورود به اتاق‌ها فعال می‌شود.','Your membership request is registered. Room access will be enabled after administrator approval.')}</p><small>{t('وضعیت: ','Status: ')}{profile?.approval_status||'pending'}</small></div>:
   <><div className="card roomCreate"><h2>{t('اتاق‌های گفتگو','Meeting rooms')}</h2><form onSubmit={createRoom} className="createForm"><input value={roomName} onChange={e=>setRoomName(e.target.value)} placeholder={t('نام اتاق جدید','New room name')} required/><button className="primary" disabled={busy}>{t('ساخت اتاق','Create room')}</button></form><div className="roomList">{rooms.map(room=><div className="roomRow" key={room.id}><div><b>{room.name}</b><small>{t('اتاق گفتگو','Meeting room')}</small></div><div className="roomActions"><button className="ghost" onClick={()=>shareRoom(room)}>{t('دعوت','Invite')}</button><button className="primary join" disabled={busy} onClick={()=>joinRoom(room)}>{t('ورود به جلسه','Join')}</button></div></div>)}{!rooms.length&&<p className="muted">{t('هنوز اتاقی ساخته نشده است.','No rooms yet. Create the first one.')}</p>}</div></div>
   {profile?.role==='admin'&&<div className="card admin"><div className="adminTitle"><h2>{t('مدیریت کاربران','User administration')}</h2><button className="ghost" onClick={openAdmin}>{t('بارگذاری کاربران','Load users')}</button></div>{adminUsers.map(u=><div className="memberRow" key={u.id}><span>{u.display_name||u.id.slice(0,8)}<small>{u.approval_status} · {u.role}</small></span><span className="memberActions"><button onClick={()=>updateMember(u.id,{approval_status:'approved'})}>✓</button><button onClick={()=>updateMember(u.id,{approval_status:'rejected'})}>×</button><button onClick={()=>updateMember(u.id,{approval_status:'suspended'})}>!</button></span></div>)}</div>}</>}
  </div>}
  {notice&&session&&<p className="notice">{notice}</p>}</section><footer><span>© SPACE ROOM</span><span>{t('ساخته‌شده برای ارتباط بهتر','Made for better connection')}</span></footer>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
