import {env} from 'cloudflare:workers';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 if(!req.headers.get('oai-authenticated-user-id')||!req.headers.get('oai-authenticated-user-email'))return new Response('Unauthorized',{status:401});
 const db=env.DB;if(!db)return new Response('Database unavailable',{status:503});
 let timer:ReturnType<typeof setTimeout>|undefined,closed=false;
 const encoder=new TextEncoder();
 const stream=new ReadableStream({
  start(controller){
   let revision=-1,count=0;
   const close=()=>{if(closed)return;closed=true;clearTimeout(timer);try{controller.close();}catch{}};
   req.signal.addEventListener('abort',close,{once:true});
   const tick=async()=>{try{
    const row=await db.prepare('SELECT revision FROM ShopSettings WHERE id=1').first<{revision:number}>();
    if(closed)return;
    if(row&&row.revision!==revision){revision=row.revision;controller.enqueue(encoder.encode(`event: change\ndata: ${JSON.stringify({revision})}\n\n`));}
    else controller.enqueue(encoder.encode(': heartbeat\n\n'));
    if(++count>=25){close();return;}
    timer=setTimeout(tick,2000);
   }catch{close();}};
   controller.enqueue(encoder.encode('retry: 1000\n\n'));void tick();
  },cancel(){closed=true;clearTimeout(timer);}
 });
 return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'}});
}
