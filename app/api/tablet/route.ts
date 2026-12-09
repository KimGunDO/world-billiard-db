import {env} from 'cloudflare:workers';
import {getState,AppError} from '@/lib/service.mjs';
import {tabletView,tabletAction} from '@/lib/tablet.mjs';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
// Owner-only trial. Device credentials must replace this gate before customer deployment.
function auth(req:Request){return req.headers.get('oai-authenticated-user-id')&&req.headers.get('oai-authenticated-user-email');}
export async function GET(req:Request){
 if(!auth(req))return reply({error:'관리자 체험용 화면입니다. 로그인이 필요합니다.'},401);
 try{return reply(tabletView(await getState(env.DB),Number(new URL(req.url).searchParams.get('table'))));}
 catch(e){return reply({error:e instanceof AppError?e.message:'점수판을 불러오지 못했습니다.'},e instanceof AppError?e.status:503);}
}
export async function POST(req:Request){
 if(!auth(req))return reply({error:'로그인이 필요합니다.'},401);
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'허용되지 않는 요청입니다.'},403);
 if(!req.headers.get('content-type')?.includes('application/json'))return reply({error:'JSON 요청이 필요합니다.'},415);
 try{const raw=await req.text();if(raw.length>8000)return reply({error:'요청이 너무 큽니다.'},413);
 return reply(await tabletAction(env.DB,JSON.parse(raw),req.headers.get('oai-authenticated-user-id')!));}
 catch(e){return reply({error:e instanceof AppError?e.message:'저장하지 못했습니다. 연결을 확인해 주세요.'},e instanceof AppError?e.status:500);}
}
