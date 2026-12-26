import React from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl,supabaseAnonKey) : null;

function App(){
 const [lang,setLang]=React.useState('fa'),[session,setSession]=React.useState(null),[email,setEmail]=React.useState(''),[password,setPassword]=React.useState(''),[notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false),[rooms,setRooms]=React.useState([]);
 const fa=lang==='fa';
 React.useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>setSession(data.session)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s)); return ()=>subscription.unsubscribe(); },[]);
 const signIn=async(e)=>{e.preventDefault();if(!supabase){setNotice(fa?'اتصال Supabase هنوز در تنظیمات تکمیل نشده است.':'Supabase is not configured yet.');return;}setBusy(true);const {error}=await supabase.auth.signInWithPassword({email,password});setNotice(error?.message||'');setBusy(false);};
 const signUp=async(e)=>{e.preventDefault();if(!supabase){setNotice(fa?'اتصال Supabase هنوز تنظیم نشده است.':'Supabase is not configured.');return;}setBusy(true);const {error}=await supabase.auth.signUp({email,password});setNotice(error?.message||(fa?'ایمیل تأیید ارسال شد.':'Confirmation email sent.'));setBusy(false);};
 const signOut=async()=>{await supabase?.auth.signOut();setRooms([]);};
 const createRoom=async()=>{setNotice(fa?'ساخت اتاق پس از اجرای مهاجرت پایگاه داده فعال می‌شود.':'Room creation will be enabled after applying the database migration.');};
 return <main className="shell">
  <header><a className="brand" href="#"><span className="planet">✦</span><span>SPACE <b>ROOM</b><small>{fa?'فضایی برای ارتباط':'A space to connect'}</small></span></a><div className="tools"><button className="ghost" onClick={()=>setLang(fa?'en':'fa')}>{fa?'EN':'فا'}</button><button className="ghost" onClick={()=>document.body.classList.toggle('light')}>◐</button></div></header>
  <section className="hero"><div className="eyebrow">{fa?'اتاق ملاقات آنلاین شما':'YOUR PRIVATE MEETING SPACE'}</div><h1>{fa?'ارتباطی فراتر از فاصله‌ها':'Meet beyond the distance.'}</h1><p>{fa?'جلسه‌های تصویری، گفتگو و همکاری در فضایی امن و ساده.':'Video meetings, conversation and collaboration in one calm, secure space.'}</p>
  {!session?<div className="auth card"><h2>{fa?'ورود به فضای خودت':'Welcome back'}</h2><form onSubmit={signIn}><label>{fa?'ایمیل':'Email'}<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label><label>{fa?'گذرواژه':'Password'}<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label><button className="primary" disabled={busy}>{busy?(fa?'لطفاً صبر کنید…':'Please wait…'):(fa?'ورود':'Sign in')}</button></form><button className="textbtn" onClick={signUp}>{fa?'حساب کاربری ندارید؟ ثبت‌نام کنید':'New here? Create an account'}</button>{notice&&<p className="notice">{notice}</p>}</div>:<div className="card dashboard"><h2>{fa?'خوش آمدی':'You are signed in'}</h2><p>{session.user.email}</p><div className="actions"><button className="primary" onClick={createRoom}>{fa?'ساخت اتاق جدید':'Create a room'}</button><button className="ghost" onClick={signOut}>{fa?'خروج':'Sign out'}</button></div>{notice&&<p className="notice">{notice}</p>}</div>}
  </section><footer><span>© SPACE ROOM</span><span>{fa?'ساخته‌شده برای ارتباط بهتر':'Made for better connection'}</span></footer>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
