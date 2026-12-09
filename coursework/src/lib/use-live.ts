import {useEffect,useState} from 'react';
import {supabase} from './client';
export function useLive(refresh:()=>Promise<unknown>){
 const [connected,setConnected]=useState(false);
 useEffect(()=>{
  let active=true,running=false,again=false;
  const load=async()=>{if(running){again=true;return;}running=true;do{again=false;try{await refresh();}catch{}}while(active&&again);running=false;};
  const channel=supabase.channel(`store-${crypto.randomUUID()}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'LiveRevision'},()=>void load()).subscribe(status=>{if(active)setConnected(status==='SUBSCRIBED');if(status==='SUBSCRIBED')void load();});
  const fallback=setInterval(()=>void load(),15000),visible=()=>{if(document.visibilityState==='visible')void load();};
  document.addEventListener('visibilitychange',visible);void load();
  return()=>{active=false;void supabase.removeChannel(channel);clearInterval(fallback);document.removeEventListener('visibilitychange',visible);};
 },[refresh]);return connected;
}
