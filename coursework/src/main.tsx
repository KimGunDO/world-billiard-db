import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import Dashboard from './dashboard';
import Tablet from './tablet/tablet';
import {supabase,call,signOut} from './lib/client';
import './globals.css';
import './access.css';
import './design.css';
import './tablet/tablet-light.css';
import Devices from './devices';
import './polish.css';
import ClubIntro from './club-intro';
type Row=Record<string,any>;
function Login(){
 const [email,setEmail]=useState(import.meta.env.VITE_ADMIN_EMAIL || ''),[code,setCode]=useState(''),[otp,setOtp]=useState(''),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function send(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');try{if(email.trim().toLowerCase()!==String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase())throw new Error('지정된 관리자 이메일로 로그인해 주세요.');const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:location.origin}});if(error)throw error;setSent(true);setMessage('메일의 로그인 링크를 열어 주세요. 확인 코드가 표시되면 아래에 입력할 수도 있습니다.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function verify(e:React.FormEvent){e.preventDefault();setBusy(true);const {error}=await supabase.auth.verifyOtp({email,token:otp.trim(),type:'email'});if(error)setMessage(error.message);else location.assign('/');setBusy(false);}
 async function pair(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');try{const r=await call({op:'pair',code}),d=await r.json();if(!r.ok)throw new Error(d.error);const {error}=await supabase.auth.setSession(d.session);if(error)throw error;location.assign(`/tablet?table=${d.table_id}`);}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 return <main className="access-page club-access"><ClubIntro/>{message&&<div className="access-message" role="status">{message}</div>}<div className="access-grid"><section><span className="access-tag">ADMIN</span><h2>관리자 로그인</h2><p>지정된 이메일로 확인 메일을 받아 로그인합니다.</p><form onSubmit={send}><label>관리자 이메일<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><button disabled={busy}>로그인 메일 받기</button></form>{sent&&<form onSubmit={verify}><label>이메일 확인 코드<input inputMode="numeric" value={otp} onChange={e=>setOtp(e.target.value)} placeholder="메일에 코드가 표시된 경우 입력"/></label><button disabled={busy||!otp}>코드 확인</button></form>}</section><section><span className="access-tag">TABLET</span><h2>당구대 태블릿 연결</h2><p>관리자 화면에서 발급한 일회용 코드를 입력하세요. 연결된 당구대만 조작할 수 있습니다.</p><form onSubmit={pair}><label>16자리 연결 코드<input autoComplete="off" spellCheck={false} required value={code} onChange={e=>setCode(e.target.value)} placeholder="ABCD-EF12-3456-7890"/></label><button disabled={busy}>이 태블릿 연결</button></form></section></div><p className="access-foot">처음에는 관리자 로그인 후 ‘태블릿 관리’에서 코드를 발급하세요.<br/>과제용 기록은 실제 영업 기록과 구분해 사용하세요.</p></main>;
}
function App(){
 const [identity,setIdentity]=useState<Row|null>(null),[ready,setReady]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;async function check(){const {data:{session}}=await supabase.auth.getSession();if(!active)return;if(!session){setReady(true);setIdentity(null);return;}try{const r=await call({op:'identity'}),d=await r.json();if(!r.ok)throw new Error(d.error);if(active){setIdentity(d);setReady(true);setError('');}}catch(e){if(active){setError((e as Error).message);setReady(true);}}}void check();const {data}=supabase.auth.onAuthStateChange(()=>{setTimeout(()=>void check(),0);});return()=>{active=false;data.subscription.unsubscribe();};},[]);
 useEffect(()=>{if(identity?.role==='tablet'&&(location.pathname!=='/tablet'||new URLSearchParams(location.search).get('table')!==String(identity.table_id)))location.replace(`/tablet?table=${identity.table_id}`);},[identity]);
 if(!ready)return <div className="access-page">접속 권한을 확인하고 있습니다.</div>;
 if(error)return <div className="access-page"><h1>접속을 확인해 주세요</h1><p>{error}</p><button onClick={()=>void signOut()}>로그아웃하고 다시 연결</button></div>;
 if(!identity)return <Login/>;
 if(identity.role==='tablet'||location.pathname==='/tablet')return <Tablet/>;
 if(location.pathname==='/devices')return <Devices/>;
 return <><div className="admin-course-banner">월드당구장 · 매장 운영 <a href="/devices">태블릿 관리</a></div><Dashboard displayName="김군도"/></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
