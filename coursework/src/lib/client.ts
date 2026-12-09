import {createClient} from '@supabase/supabase-js';
// Publishable key: deliberately safe for browsers. Business tables deny client access with RLS.
export const SUPABASE_URL=import.meta.env.VITE_SUPABASE_URL;
export const PUBLISHABLE_KEY=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase=createClient(SUPABASE_URL,PUBLISHABLE_KEY);
export async function call(body:Record<string,unknown>){
 const {data:{session}}=await supabase.auth.getSession();
 const r=await fetch(`${SUPABASE_URL}/functions/v1/billiard`,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY,...(session?{Authorization:`Bearer ${session.access_token}`}:{})},body:JSON.stringify(body)});
 return r;
}
export async function apiFetch(path:string,options:RequestInit={}){
 const url=new URL(path,location.origin),tablet=url.pathname==='/api/tablet';
 if(options.method==='POST')return call({...JSON.parse(String(options.body)),op:tablet?'tablet-action':'action'});
 return call({op:tablet?'tablet-read':url.searchParams.has('export')?'export':'read',table_id:Number(url.searchParams.get('table'))});
}
export async function signOut(){await supabase.auth.signOut();location.assign('/');}
