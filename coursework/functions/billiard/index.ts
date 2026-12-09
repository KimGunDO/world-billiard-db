import {createClient} from 'npm:@supabase/supabase-js@2.99.3';
import {getState,runAction,AppError} from './service.mjs';
import {createPairCodes} from './pair-codes.mjs';
import {tabletView,tabletAction} from './tablet.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const tables=['ShopSettings','BilliardTable','Member','PlaySession','Product','ProductOrder','OrderItem','CreditAccount','CreditRepayment','Payment','AuditEvent','Game','ScoreEvent'];
const quote=(sql:string)=>sql.replace(new RegExp('\\b('+tables.join('|')+')\\b','g'),'"$1"');
const db={prepare(sql:string){return {sql:quote(sql),args:[] as unknown[],bind(...args:unknown[]){return {...this,args};},async first(){return (await db.batch([this]))[0].results[0]||null;},async all(){return (await db.batch([this]))[0];}};},async batch(statements:unknown[]){const {data,error}=await admin.rpc('execute_batch',{statements});if(error)throw new Error(error.message);return data;}};
const hash=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('',{headers});
 if(req.method!=='POST')return reply({error:'POST required'},405);
 try{
  const text=await req.text();if(text.length>64000)return reply({error:'요청이 너무 큽니다.'},413);const body=JSON.parse(text);
  if(body.op==='pair'){
   const code=String(body.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
   if(!/^[A-F0-9]{16}$/.test(code))return reply({error:'16자리 연결 코드를 확인해 주세요.'},400);
   const digest=await hash(code);const {data:p}=await admin.from('PairCode').select('table_id').eq('code_hash',digest).is('used_at',null).gt('expires_at',new Date().toISOString()).maybeSingle();
   if(!p)return reply({error:'연결 코드가 만료되었거나 올바르지 않습니다.'},400);
   const email=`tablet-${crypto.randomUUID()}@devices.invalid`,password=crypto.randomUUID()+crypto.randomUUID();
   const {data:u,error:ue}=await admin.auth.admin.createUser({email,password,email_confirm:true});if(ue||!u.user)throw new Error('device_create_failed');
   const {data:tid,error:pe}=await admin.rpc('claim_pairing',{code_digest:digest,device_user:u.user.id});
   if(pe){await admin.auth.admin.deleteUser(u.user.id);return reply({error:'이미 사용되거나 만료된 코드입니다.'},409);}
   const deviceClient=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
   const {data:login,error:le}=await deviceClient.auth.signInWithPassword({email,password});if(le)throw le;
   return reply({session:login.session,table_id:tid});
  }
  const jwt=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'');if(!jwt)return reply({error:'로그인이 필요합니다.'},401);
  const {data:{user},error:authError}=await admin.auth.getUser(jwt);if(authError||!user)return reply({error:'로그인이 만료되었습니다.'},401);
  const {data:access}=await admin.from('AdminAccess').select('email').eq('email',(user.email||'').toLowerCase()).maybeSingle();
  const isAdmin=!!access&&!!user.email_confirmed_at;
  const {data:device}=isAdmin?{data:null}:await admin.from('TabletDevice').select('table_id,active').eq('user_id',user.id).eq('active',true).maybeSingle();
  if(!isAdmin&&!device)return reply({error:'관리자 권한 또는 등록된 태블릿이 필요합니다.'},403);
  if(body.op==='identity')return reply({role:isAdmin?'admin':'tablet',table_id:device?.table_id,email:isAdmin?user.email:null});
  if(!isAdmin){
   if(body.op==='tablet-read')return reply(tabletView(await getState(db),device!.table_id));
   if(body.op==='tablet-action'){
    if(Number(body.data?.table_id)!==device!.table_id)return reply({error:'다른 당구대는 조작할 수 없습니다.'},403);
    return reply(await tabletAction(db,body,user.id));
   }
   return reply({error:'관리자 전용 기능입니다.'},403);
  }
  if(body.op==='read')return reply(await getState(db));
  if(body.op==='action')return reply(await runAction(db,body,user.id));
  if(body.op==='tablet-read')return reply(tabletView(await getState(db),body.table_id));
  if(body.op==='tablet-action')return reply(await tabletAction(db,body,user.id));
  if(body.op==='export'){const s=await getState(db);const audit=await db.prepare('SELECT * FROM AuditEvent').all(),scores=await db.prepare('SELECT * FROM ScoreEvent').all();return reply({...s,format:'billiardcare-postgres-v1',audit:audit.results,scoreEvents:scores.results});}
  if(body.op==='devices'){const {data,error}=await admin.from('TabletDevice').select('user_id,table_id,label,active,created_at').order('created_at');if(error)throw error;return reply({devices:data});}
  if(body.op==='pair-code'||body.op==='pair-codes'){
   const s=await getState(db);let codes;
   try{codes=await createPairCodes(body.op==='pair-code'?[Number(body.table_id)]:body.table_ids,s.tables);}catch{return reply({error:'연결할 당구대를 선택해 주세요.'},400);}
   const {error}=await admin.from('PairCode').insert(codes.map(({table_id,code_hash,expires_at})=>({table_id,code_hash,expires_at})));if(error)throw error;
   const result=codes.map(({table_id,code,expires_at})=>({table_id,code,expires_at}));
   return reply(body.op==='pair-code'?result[0]:{codes:result});
  }
  if(body.op==='revoke-device'){const {error}=await admin.from('TabletDevice').update({active:false}).eq('user_id',body.user_id);if(error)throw error;return reply({ok:true});}
  return reply({error:'지원하지 않는 작업입니다.'},400);
 }catch(e){if(e instanceof AppError)return reply({error:e.message},e.status);const msg=String(e?.message||'');if(msg.includes('stale_revision'))return reply({error:'다른 화면에서 변경되었습니다. 최신 상태를 확인해 주세요.'},409);console.error('billiard request failed',msg.slice(0,200));return reply({error:'처리에 실패했습니다. 최신 상태를 확인한 뒤 다시 시도해 주세요.'},500);}
});
