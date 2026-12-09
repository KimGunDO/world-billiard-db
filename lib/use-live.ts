'use client';
import {useEffect,useState} from 'react';
export function useLive(refresh:()=>Promise<unknown>){
 const [connected,setConnected]=useState(false);
 useEffect(()=>{
  let active=true,running=false,again=false;
  const load=async()=>{if(running){again=true;return;}running=true;do{again=false;try{await refresh();}catch{} }while(active&&again);running=false;};
  const events=new EventSource('/api/events');
  events.onopen=()=>{if(active)setConnected(true);};
  events.onerror=()=>{if(active)setConnected(false);};
  events.addEventListener('change',()=>void load());
  const fallback=setInterval(()=>void load(),15000);
  const onVisible=()=>{if(document.visibilityState==='visible')void load();};
  document.addEventListener('visibilitychange',onVisible);void load();
  return()=>{active=false;events.close();clearInterval(fallback);document.removeEventListener('visibilitychange',onVisible);};
 },[refresh]);
 return connected;
}
