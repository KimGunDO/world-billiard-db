import {env} from 'cloudflare:workers';
import {getState,runAction,AppError} from '@/lib/service.mjs';
export const dynamic='force-dynamic';
function response(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
function auth(req:Request){return req.headers.get('oai-authenticated-user-id')&&req.headers.get('oai-authenticated-user-email');}
export async function GET(req:Request){
 if(!auth(req))return response({error:'로그인이 필요합니다.'},401);
 if(!env.DB)return response({error:'데이터베이스 연결을 준비하고 있습니다.'},503);
 try{
  if(new URL(req.url).searchParams.get('export')==='1'){
   const data=await getState(env.DB);const audit=await env.DB.prepare('SELECT * FROM AuditEvent ORDER BY event_id').all();
   const scores=await env.DB.prepare('SELECT * FROM ScoreEvent ORDER BY event_id').all();
   return response({format:'billiardcare-backup-v2',exportedAt:new Date().toISOString(),...data,audit:audit.results,scoreEvents:scores.results});
  }
  return response(await getState(env.DB));
 }catch{return response({error:'저장된 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'},503);}
}
export async function POST(req:Request){
 if(!auth(req))return response({error:'로그인이 필요합니다.'},401);
 const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)return response({error:'허용되지 않은 요청입니다.'},403);
 if(!req.headers.get('content-type')?.includes('application/json'))return response({error:'JSON 요청이 필요합니다.'},415);
 if(!env.DB)return response({error:'데이터베이스에 연결할 수 없습니다.'},503);
 try{const raw=await req.text();if(raw.length>60000)return response({error:'요청 크기가 너무 큽니다.'},413);const result=await runAction(env.DB,JSON.parse(raw),req.headers.get('oai-authenticated-user-id')!);return response(result);}
 catch(e){if(e instanceof AppError)return response({error:e.message},e.status);if(e instanceof SyntaxError)return response({error:'요청 내용을 확인해 주세요.'},400);return response({error:'저장하지 못했습니다. 연결을 확인하고 같은 작업을 다시 시도해 주세요.'},500);}
}
