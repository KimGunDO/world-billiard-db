import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {runAction,getState} from '../coursework/functions/billiard/service.mjs';
import {fee,orderTotal,balance,memberSessions} from '../coursework/functions/billiard/domain.mjs';
import {tabletView,tabletAction} from '../coursework/functions/billiard/tablet.mjs';
const sql=fs.readFileSync(new URL('../drizzle/0000_puzzling_rachel_grey.sql',import.meta.url),'utf8');
function database(){const native=new DatabaseSync(':memory:');native.exec('PRAGMA foreign_keys=ON');native.exec(sql.replace("IN ('접수','완료','취소')","IN ('접수','처리중','완료','취소')"));native.exec(fs.readFileSync(new URL('../drizzle/0001_tablet_games.sql',import.meta.url),'utf8'));native.exec(fs.readFileSync(new URL('../coursework/database/base-fee.sql',import.meta.url),'utf8'));return {native,prepare(sql){const obj={sql,args:[],bind(...args){return {...this,args};},async first(){return native.prepare(this.sql).get(...this.args)||null;},async all(){return {results:native.prepare(this.sql).all(...this.args)};}};return obj;},async batch(statements){native.exec('BEGIN');try{const r=statements.map(x=>({results:native.prepare(x.sql).all(...x.args)}));native.exec('COMMIT');return r;}catch(e){native.exec('ROLLBACK');throw e;}}};}
const at='2026-12-03T06:00:00.000Z',later='2026-12-03T07:05:00.000Z';
test('태블릿 주문: 자기 이용 건만 허용, 중복 방지, 서버 가격 적용, 종료 후 거부',async()=>{
 const db=await setup();await act(db,'start',{table_id:1});await act(db,'start',{table_id:2});await act(db,'product-save',{product_name:'물',current_price:1000});
 const submit=async(data,key=crypto.randomUUID())=>tabletAction(db,{action:'tablet-order',data,requestKey:key,revision:(await getState(db)).settings.revision},'device');
 await assert.rejects(()=>submit({table_id:1,session_id:2,items:[{product_id:1,quantity:1}]}),/이 당구대/);
 const data={table_id:1,session_id:1,items:[{product_id:1,quantity:2,unit_price:1}]},key=crypto.randomUUID();await submit(data,key);await submit(data,key);
 let s=await getState(db);assert.equal(s.orders.length,1);assert.equal(orderTotal(s,1),2000);assert.equal(s.items[0].unit_price,1000);
 assert.equal(tabletView(s,1).orders.length,1);assert.equal(tabletView(s,2).orders.length,0);assert.equal(tabletView(s,1).products.length,1);
 await act(db,'order-status',{id:s.orders[0].order_id,status:'처리중'});assert.equal(tabletView(await getState(db),1).orders[0].order_status,'처리중');assert.equal(orderTotal(await getState(db),1),2000);
 await act(db,'order-status',{id:s.orders[0].order_id,status:'완료'});assert.equal(tabletView(await getState(db),1).orders[0].order_status,'완료');
 await act(db,'product-save',{id:1,product_name:'물',current_price:1000,is_available:false});await assert.rejects(()=>submit(data),/판매 중/);
 assert.equal(tabletView(await getState(db),1).products.length,0);
 db.native.exec("UPDATE PlaySession SET stopped_at='2026-12-03T07:05:00Z' WHERE session_id=1");await assert.rejects(()=>submit(data),/종료/);db.native.close();
});
async function act(db,action,data={},time=at,key=crypto.randomUUID()){const s=await getState(db);return runAction(db,{action,data,revision:s.settings?.revision,requestKey:key},'test-user',time);}
async function setup(){const db=database();await act(db,'setup',{shop_name:'월드당구장',rounding:'floor10',minimum_fee:0,tables:[{table_no:1,table_type:'국제식 대대',rate_per_10min:1400},{table_no:6,table_type:'일반 4구',rate_per_10min:1200}]});return db;}
test('65분 국제식 대대는 8,400원, 4구는 7,200원; 시간 경계와 최소요금',()=>{
const s={started_at:at,applied_rounding:'floor10',applied_rate_per_10min:1400,applied_minimum_fee:0};assert.equal(fee(s,later),8400);assert.equal(fee({...s,applied_rate_per_10min:1200},later),7200);assert.equal(fee(s,'2026-12-03T06:09:59Z'),0);assert.equal(fee(s,'2026-12-03T06:10:00Z'),1400);assert.equal(fee({...s,applied_minimum_fee:1400},at),1400);
});

test('태블릿 시작·점수·차례·종료 후 요금 동결, 관리자 정산 후 재시작',async()=>{
 const db=await setup();await act(db,'game-start',{table_id:1,players:[{name:'흰 공',target:20},{name:'노란 공',target:25}]});
 let s=await getState(db),g=s.games[0];assert.equal(s.sessions.length,1);
 const score={table_id:1,game_id:g.game_id,version:g.version,player_index:0,delta:1};const key=crypto.randomUUID();
 await act(db,'game-score',score,at,key);await act(db,'game-score',score,at,key);
 s=await getState(db);g=s.games[0];assert.equal(JSON.parse(g.players_json)[0].score,1);
 await assert.rejects(()=>act(db,'game-score',score),/점수판이 변경/);
 await act(db,'game-turn',{table_id:1,game_id:g.game_id,version:g.version});s=await getState(db);g=s.games[0];assert.equal(g.current_player,1);
 await act(db,'game-end',{table_id:1,game_id:g.game_id,version:g.version},later);
 s=await getState(db);assert.equal(s.sessions[0].stopped_at,later);assert.equal(s.sessions[0].ended_at,null);assert.equal(s.payments.length,0);
 assert.equal(fee(s.sessions[0],'2026-12-03T09:00:00Z'),8400);
 await assert.rejects(()=>act(db,'game-start',{table_id:1,players:[{name:'다음',target:20}]}),/정산/);
 await assert.rejects(()=>act(db,'game-score',{...score,version:g.version+1}),/종료/);
 await act(db,'finish',{session_id:1,kind:'즉시결제',method:'현금',confirmed_total:8400},'2026-12-03T09:00:00Z');
 s=await getState(db);assert.equal(s.payments[0].amount,8400);assert.equal(s.sessions[0].ended_at,later);
 await act(db,'game-start',{table_id:1,players:[{name:'다음',target:20}]},'2026-12-03T09:01:00Z');assert.equal((await getState(db)).sessions.length,2);db.native.close();
});

test('태블릿 응답에 회원 연락처·다른 당구대·결제내역이 없고 관리자 작업 거부',async()=>{
 const db=await setup();await act(db,'member-save',{member_name:'비공개 회원',phone:'01099994444'});await act(db,'start',{table_id:2,member_id:1});
 const view=tabletView(await getState(db),1);assert.equal(view.session,null);assert.equal(view.table.table_id,1);assert.ok(!JSON.stringify(view).includes('01099994444'));assert.equal(view.members,undefined);assert.equal(view.payments,undefined);
 await assert.rejects(()=>tabletAction(db,{action:'settings',data:{table_id:1}},'owner'),/허용하지/);db.native.close();
});

test('두 화면의 동시 점수 입력은 충돌을 감지하고 음수 점수·잘못된 인원 거부',async()=>{
 const db=await setup();await assert.rejects(()=>act(db,'game-start',{table_id:1,players:[]}),/인원/);
 await act(db,'game-start',{table_id:1,players:[{name:'선수',target:10}]});let s=await getState(db),g=s.games[0];
 await assert.rejects(()=>act(db,'game-score',{table_id:1,game_id:g.game_id,version:g.version,player_index:0,delta:-1}),/0~9999/);
 const jobs=[1,2].map(()=>({action:'game-score',revision:s.settings.revision,requestKey:crypto.randomUUID(),data:{table_id:1,game_id:g.game_id,version:g.version,player_index:0,delta:1}}));
 const result=await Promise.allSettled(jobs.map(b=>runAction(db,b,'owner',at)));assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
 s=await getState(db);assert.equal(JSON.parse(s.games[0].players_json)[0].score,1);db.native.close();
});
test('비회원 이용, 상품 주문, 가격 보존, 즉시결제와 중복 종료 방지',async()=>{
const db=await setup();await act(db,'start',{table_id:1});await assert.rejects(()=>act(db,'start',{table_id:1}),/이미 이용/);await act(db,'product-save',{product_name:'콜라',category:'음료',current_price:2000});await act(db,'order',{session_id:1,items:[{product_id:1,quantity:2}]});await act(db,'product-save',{id:1,product_name:'콜라 리뉴얼',category:'음료',current_price:3000,is_available:true});let s=await getState(db);assert.equal(orderTotal(s,1),4000);assert.equal(s.items[0].product_name_snapshot,'콜라');await act(db,'finish',{session_id:1,kind:'즉시결제',method:'카드',confirmed_total:12400},later);s=await getState(db);assert.equal(s.payments[0].amount,12400);assert.equal(s.sessions[0].usage_fee,8400);assert.equal(s.sessions[0].settle_status,'즉시결제');await assert.rejects(()=>act(db,'finish',{session_id:1,kind:'외상',member_id:1,confirmed_total:12400},later),/종료/);await assert.rejects(()=>act(db,'order-status',{id:1,status:'취소'}),/종료/);db.native.close();
});
test('회원 외상과 부분상환, 초과상환·탈퇴 방지 및 완납 후 탈퇴',async()=>{
const db=await setup();await act(db,'member-save',{member_name:'테스트회원',phone:'010-1234-5678'});await act(db,'start',{table_id:1,member_id:1});await assert.rejects(()=>act(db,'finish',{session_id:1,kind:'외상',confirmed_total:8400},later),/회원/);await act(db,'finish',{session_id:1,kind:'외상',member_id:1,confirmed_total:8400},later);await act(db,'repay',{credit_id:1,amount:5000,method:'현금'},later);let s=await getState(db);assert.equal(balance(s,s.credits[0]),3400);await assert.rejects(()=>act(db,'repay',{credit_id:1,amount:3401,method:'카드'}),/초과/);await assert.rejects(()=>act(db,'member-save',{id:1,member_name:'테스트회원',phone:'01012345678',member_status:'탈퇴'}),/잔액/);await act(db,'repay',{credit_id:1,amount:3400,method:'계좌이체'});await act(db,'member-save',{id:1,member_name:'테스트회원',phone:'01012345678',member_status:'탈퇴'});await assert.rejects(()=>act(db,'start',{table_id:1,member_id:1}),/정상/);db.native.close();
});
test('요청 재시도는 한 번만 저장, 오래된 화면 변경은 거부, 실패는 롤백',async()=>{
const db=await setup();const key=crypto.randomUUID();await act(db,'member-save',{member_name:'홍길동',phone:'01011112222'},at,key);await act(db,'member-save',{member_name:'홍길동',phone:'01011112222'},at,key);let s=await getState(db);assert.equal(s.members.length,1);const rev=s.settings.revision;await assert.rejects(()=>runAction(db,{requestKey:crypto.randomUUID(),revision:rev-1,action:'start',data:{table_id:1}},'test'),/변경/);await assert.rejects(()=>act(db,'member-save',{member_name:'중복',phone:'01011112222'}),/이미 등록/);s=await getState(db);assert.equal(s.settings.revision,rev);assert.equal(s.members.length,1);db.native.close();
});
test('동일 revision의 동시 시작 및 동시 상환은 한 건만 처리',async()=>{
const db=await setup();let s=await getState(db);const bodies=[1,2].map(()=>({action:'start',data:{table_id:1},revision:s.settings.revision,requestKey:crypto.randomUUID()}));const res=await Promise.allSettled(bodies.map(b=>runAction(db,b,'test',at)));assert.equal(res.filter(r=>r.status==='fulfilled').length,1);s=await getState(db);assert.equal(s.sessions.length,1);await act(db,'member-save',{member_name:'김회원',phone:'01099998888'});await act(db,'finish',{session_id:1,kind:'외상',member_id:1,confirmed_total:8400},later);s=await getState(db);const pay=[1,2].map(()=>({action:'repay',data:{credit_id:1,amount:6000,method:'현금'},revision:s.settings.revision,requestKey:crypto.randomUUID()}));const r=await Promise.allSettled(pay.map(b=>runAction(db,b,'test',later)));assert.equal(r.filter(x=>x.status==='fulfilled').length,1);s=await getState(db);assert.equal(balance(s,s.credits[0]),2400);db.native.close();
});
test('설정 변경은 과거 적용 요금을 바꾸지 않고 취소 주문은 정산에서 제외',async()=>{
const db=await setup();await act(db,'start',{table_id:1});await act(db,'settings',{shop_name:'월드당구장',rounding:'ceil10',minimum_fee:5000});let s=await getState(db);assert.equal(fee(s.sessions[0],later),8400);await act(db,'product-save',{product_name:'생수',category:'음료',current_price:1000});await act(db,'order',{session_id:1,items:[{product_id:1,quantity:2}]});await act(db,'order-status',{id:1,status:'취소'});s=await getState(db);assert.equal(orderTotal(s,1),0);await assert.rejects(()=>act(db,'finish',{session_id:1,kind:'즉시결제',method:'현금',confirmed_total:1},later),/금액/);assert.equal((await getState(db)).sessions[0].ended_at,null);db.native.close();
});


test('선수 점수 초기화는 다른 선수·이용 시간·요금·주문을 보존하고 재시도 및 오래된 요청을 보호',async()=>{
 const db=await setup();await act(db,'game-start',{table_id:1,players:[{name:'A',target:20},{name:'B',target:20}]});
 for(const index of [0,0,1]){const g=(await getState(db)).games[0];await act(db,'game-score',{table_id:1,game_id:g.game_id,version:g.version,player_index:index,delta:1});}
 await act(db,'product-save',{product_name:'물',current_price:1000});await act(db,'order',{session_id:1,items:[{product_id:1,quantity:2}]});
 const before=await getState(db),g=before.games[0],key=crypto.randomUUID();
 const body={action:'game-reset',requestKey:key,revision:before.settings.revision,data:{table_id:1,game_id:g.game_id,version:g.version,player_index:0}};
 await tabletAction(db,body,'device');await tabletAction(db,body,'device');
 const after=await getState(db);assert.deepEqual(JSON.parse(after.games[0].players_json).map(p=>p.score),[0,1]);
 assert.deepEqual(after.sessions,before.sessions);assert.deepEqual(after.orders,before.orders);assert.equal(fee(after.sessions[0],later),8400);
 assert.equal(after.games[0].version,g.version+1);assert.equal(after.games[0].ended_at,null);
 await assert.rejects(()=>act(db,'game-reset',body.data),/점수판이 변경/);
 const current={...body.data,version:after.games[0].version};
 await assert.rejects(()=>act(db,'game-reset',{...current,player_index:9}),/선수/);
 await act(db,'game-end',current,later);await assert.rejects(()=>act(db,'game-reset',{...current,version:current.version+1}),/종료/);
 db.native.close();
});

test('기본 3000원 + 완료된 10분 요금, 과거 이용 보존 및 양쪽 시작 경로',async()=>{
 const db=await setup();await act(db,'start',{table_id:1});const old=(await getState(db)).sessions[0];
 await act(db,'settings',{shop_name:'월드당구장',rounding:'floor10',minimum_fee:0,base_fee:3000});
 await act(db,'game-start',{table_id:2,players:[{name:'A',target:20}]});let s=await getState(db),a=s.sessions[1];
 assert.equal(a.applied_base_fee,3000);assert.equal(fee(old,later),8400);
 for(const [minutes,expected] of [[0,3000],[9,3000],[10,4200],[20,5400],[65,10200]])assert.equal(fee(a,new Date(Date.parse(at)+minutes*60000)),expected);
 assert.equal(tabletView(s,2).session.applied_base_fee,3000);assert.equal(tabletView(s,2).baseFee,3000);
 await act(db,'finish',{session_id:1,kind:'즉시결제',method:'현금',confirmed_total:8400},later);
 await act(db,'start',{table_id:1});s=await getState(db);a=s.sessions[2];
 for(const [minutes,expected] of [[0,3000],[10,4400],[20,5800],[65,11400]])assert.equal(fee(a,new Date(Date.parse(at)+minutes*60000)),expected);
 assert.equal(fee(a,Date.parse(at)+599999),3000);assert.equal(fee(a,Date.parse(at)+600000),4400);
 await act(db,'settings',{shop_name:'월드당구장',rounding:'floor10',minimum_fee:0,base_fee:5000});assert.equal(fee((await getState(db)).sessions[2],later),11400);
 db.native.close();
});

test('비회원 시작 후 회원 외상 정산은 이용 회원을 연결하고 과거 누락 기록도 표시',async()=>{
 const db=await setup();await act(db,'member-save',{member_name:'회원',phone:'01012345678'});await act(db,'game-start',{table_id:1,players:[{name:'A',target:20}]});
 await act(db,'finish',{session_id:1,kind:'외상',member_id:1,confirmed_total:8400},later);
 const s=await getState(db);assert.equal(s.sessions[0].member_id,1);assert.equal(memberSessions(s,1).length,1);
 const legacy={...s,sessions:s.sessions.map(a=>({...a,member_id:null}))};assert.equal(memberSessions(legacy,1).length,1);
 assert.equal(memberSessions({...legacy,credits:[]},1).length,0);
 assert.equal(memberSessions({...s,sessions:s.sessions.map(a=>({...a,member_id:2}))},1).length,0);
 db.native.close();
});
