import {fee,orderTotal,balance} from './domain.mjs';
export class AppError extends Error {constructor(message,status=400){super(message);this.status=status;}}
function fail(message,status=400){throw new AppError(message,status);}
const requireValue=(ok,msg)=>{if(!ok)fail(msg);};
function str(v,label,max=100){const s=String(v??'').trim();requireValue(s.length>0&&s.length<=max,`${label}을(를) 확인해 주세요.`);return s;}
function num(v,label,min=0,max=10000000){const n=Number(v);requireValue(Number.isSafeInteger(n)&&n>=min&&n<=max,`${label}을(를) 확인해 주세요.`);return n;}
function method(v){requireValue(['현금','카드','계좌이체'].includes(v),'결제 수단을 선택해 주세요.');return v;}
const tableNames={settings:'ShopSettings',tables:'BilliardTable',members:'Member',sessions:'PlaySession',products:'Product',orders:'ProductOrder',items:'OrderItem',credits:'CreditAccount',repayments:'CreditRepayment',payments:'Payment',games:'Game'};
export async function getState(db){
 const keys=Object.keys(tableNames);
 const results=await db.batch(keys.map(k=>db.prepare(`SELECT * FROM ${tableNames[k]}`)));
 const state=Object.fromEntries(keys.map((k,i)=>[k,results[i].results]));
 state.settings=state.settings[0]||null;
 return {...state,serverTime:new Date().toISOString()};
}
export async function runAction(db,body,actor,now=new Date().toISOString()){
 const key=str(body.requestKey,'요청 식별자',100);
 requireValue(/^[a-zA-Z0-9-]{10,100}$/.test(key),'요청 식별자가 올바르지 않습니다.');
 if(await db.prepare('SELECT event_id FROM AuditEvent WHERE request_key=?').bind(key).first())return {ok:true,replayed:true};
 const s=await getState(db),d=body.data||{},action=body.action;
 const q=[],add=(sql,...args)=>q.push(db.prepare(sql).bind(...args));
 const member=id=>{const m=s.members.find(m=>m.member_id===Number(id));requireValue(m&&m.member_status==='정상','정상 상태의 회원을 선택해 주세요.');return m;};
 const open=id=>{const a=s.sessions.find(v=>v.session_id===Number(id));requireValue(a&&!a.ended_at,'이미 종료되었거나 존재하지 않는 이용 건입니다.');return a;};
 if(action==='setup'){
  requireValue(!s.settings,'이미 초기 설정을 완료했습니다.');
  const name=str(d.shop_name||'월드당구장','매장명',60);
  requireValue(['floor10','ceil10','minute'].includes(d.rounding),'요금 계산 방식을 선택해 주세요.');
  requireValue(Array.isArray(d.tables)&&d.tables.length>0&&d.tables.length<=100,'당구대를 등록해 주세요.');
  add('INSERT INTO ShopSettings (id,shop_name,rounding,minimum_fee,base_fee,revision,created_at) VALUES(1,?,?,?,?,0,?)',name,d.rounding,num(d.minimum_fee||0,'최소 이용료'),num(d.base_fee||0,'기본요금'),now);
  d.tables.forEach(t=>{requireValue(['국제식 대대','일반 4구'].includes(t.table_type),'당구대 종류를 확인해 주세요.');add('INSERT INTO BilliardTable (table_no,table_type,rate_per_10min,is_enabled) VALUES(?,?,?,1)',num(t.table_no,'당구대 번호',1,999),t.table_type,num(t.rate_per_10min,'요금'));});
  add('INSERT INTO AuditEvent(request_key,action,actor_id,created_at,expected_revision,detail) VALUES(?,?,?,?,0,?)',key,action,actor,now,JSON.stringify({table_count:d.tables.length}));
 }else{
  requireValue(s.settings,'먼저 매장 초기 설정을 완료해 주세요.');
  if(body.revision!==s.settings.revision)fail('다른 화면에서 데이터가 변경되었습니다. 최신 내용을 확인한 뒤 다시 실행해 주세요.',409);
  add('INSERT INTO AuditEvent(request_key,action,actor_id,created_at,expected_revision,detail) VALUES(?,?,?,?,?,?)',key,action,actor,now,s.settings.revision,JSON.stringify({id:d.id??d.session_id??d.credit_id??d.table_id??null}));
  switch(action){
   case 'game-start':{
    const t=s.tables.find(t=>t.table_id===Number(d.table_id));requireValue(t&&t.is_enabled,'운영 중인 당구대를 선택해 주세요.');
    requireValue(!s.sessions.some(x=>x.table_id===t.table_id&&!x.ended_at),'이미 이용 중이거나 정산을 기다리는 당구대입니다.');
    requireValue(Array.isArray(d.players)&&d.players.length>=1&&d.players.length<=4,'인원은 1~4명으로 설정해 주세요.');
    const players=d.players.map((p,i)=>({name:str(p.name||`${i+1}번 선수`,'선수 이름',20),target:num(p.target,'목표 점수',1,999),score:0}));
    add('INSERT INTO PlaySession(table_id,started_at,applied_rate_per_10min,applied_rounding,applied_minimum_fee,applied_base_fee,settle_status) VALUES(?,?,?,?,?,?,?)',t.table_id,now,t.rate_per_10min,s.settings.rounding,s.settings.minimum_fee,s.settings.base_fee||0,'미정산');
    add('INSERT INTO Game(session_id,players_json,created_at) SELECT session_id,?,? FROM PlaySession WHERE table_id=? AND ended_at IS NULL',JSON.stringify(players),now,t.table_id);break;
   }
   case 'game-reset':
   case 'game-score':
   case 'game-turn':
   case 'game-end':{
    const a=s.sessions.find(x=>x.table_id===Number(d.table_id)&&!x.ended_at);
    requireValue(a&&!a.stopped_at,'이미 게임이 종료되었거나 이용 중인 당구대가 아닙니다.');
    const g=s.games.find(x=>x.session_id===a.session_id);requireValue(g&&!g.ended_at,'태블릿에서 시작한 게임을 찾을 수 없습니다.');
    requireValue(d.game_id===g.game_id&&d.version===g.version,'점수판이 변경되었습니다. 최신 점수를 확인하고 다시 눌러 주세요.');
    const players=JSON.parse(g.players_json);
    if(action==='game-reset'){
     const index=num(d.player_index,'선수',0,players.length-1);players[index].score=0;
     add('UPDATE Game SET players_json=?,version=version+1 WHERE game_id=?',JSON.stringify(players),g.game_id);
     // Resets are recorded as game-reset in AuditEvent; ScoreEvent records only +/-1 changes.
    }else if(action==='game-score'){
     const index=num(d.player_index,'선수',0,players.length-1);requireValue(d.delta===1||d.delta===-1,'점수 변경을 확인해 주세요.');
     const next=players[index].score+d.delta;requireValue(next>=0&&next<=9999,'점수는 0~9999점까지 기록할 수 있습니다.');players[index].score=next;
     add('UPDATE Game SET players_json=?,version=version+1 WHERE game_id=?',JSON.stringify(players),g.game_id);
     add('INSERT INTO ScoreEvent(game_id,request_key,player_index,delta,created_at) VALUES(?,?,?,?,?)',g.game_id,key,index,d.delta,now);
    }else if(action==='game-turn'){
     const next=(g.current_player+1)%players.length;
     add('UPDATE Game SET current_player=?,inning=?,version=version+1 WHERE game_id=?',next,g.inning+(next===0?1:0),g.game_id);
    }else{
     add('UPDATE Game SET ended_at=?,version=version+1 WHERE game_id=?',now,g.game_id);
     add('UPDATE PlaySession SET stopped_at=?,usage_fee=? WHERE session_id=?',now,fee(a,now),a.session_id);
    }
    break;
   }
   case 'start':{
    const t=s.tables.find(t=>t.table_id===Number(d.table_id));requireValue(t&&t.is_enabled,'운영 중인 당구대를 선택해 주세요.');requireValue(!s.sessions.some(x=>x.table_id===t.table_id&&!x.ended_at),'이미 이용 중인 당구대입니다.');
    const m=d.member_id?member(d.member_id).member_id:null;
    add('INSERT INTO PlaySession(table_id,member_id,started_at,applied_rate_per_10min,applied_rounding,applied_minimum_fee,applied_base_fee,settle_status) VALUES(?,?,?,?,?,?,?,?)',t.table_id,m,now,t.rate_per_10min,s.settings.rounding,s.settings.minimum_fee,s.settings.base_fee||0,'미정산');break;
   }
   case 'finish':{
    const a=open(d.session_id);const usage=fee(a,now),total=usage+orderTotal(s,a.session_id);
    requireValue(Number.isSafeInteger(d.confirmed_total)&&d.confirmed_total===total,'시간 경과로 정산 금액이 변경되었습니다. 금액을 다시 확인해 주세요.');
    requireValue(d.kind==='즉시결제'||d.kind==='외상','정산 방식을 선택해 주세요.');
    let m=null,pm=null;
    if(d.kind==='외상'){m=member(d.member_id).member_id;requireValue(total>0,'0원 이용은 즉시결제로 종료해 주세요.');}else pm=method(d.method);
    add('UPDATE PlaySession SET member_id=COALESCE(member_id,?),ended_at=?,usage_fee=?,settle_status=?,settle_method=? WHERE session_id=?',m,a.stopped_at||now,usage,d.kind,pm,a.session_id);
    add('UPDATE Game SET ended_at=COALESCE(ended_at,?),version=version+1 WHERE session_id=?',now,a.session_id);
    if(m)add('INSERT INTO CreditAccount(session_id,member_id,credit_amount,created_at,memo) VALUES(?,?,?,?,?)',a.session_id,m,total,now,String(d.memo||'').slice(0,255));
    else add('INSERT INTO Payment(session_id,amount,method,paid_at) VALUES(?,?,?,?)',a.session_id,total,pm,now);
    break;
   }
   case 'tablet-order':
   case 'order':{
    if(action==='tablet-order')requireValue(s.sessions.some(a=>a.session_id===d.session_id&&a.table_id===d.table_id&&!a.ended_at),'이 당구대의 현재 이용 건에만 주문할 수 있습니다.');
    const a=open(d.session_id);requireValue(!a.stopped_at,'게임이 종료되어 추가 주문할 수 없습니다.');requireValue(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=100,'상품을 하나 이상 선택해 주세요.');
    const seen=new Set();const lines=d.items.map(i=>{const p=s.products.find(p=>p.product_id===Number(i.product_id));requireValue(p&&p.is_available,'판매 중인 상품을 선택해 주세요.');requireValue(!seen.has(p.product_id),'중복 상품은 수량으로 입력해 주세요.');seen.add(p.product_id);return {p,qty:num(i.quantity,'수량',1,99)};});
    add('INSERT INTO ProductOrder(session_id,ordered_at,order_status,request_key) VALUES(?,?,?,?)',a.session_id,now,'접수',key);
    lines.forEach(({p,qty})=>add('INSERT INTO OrderItem(order_id,product_id,product_name_snapshot,quantity,unit_price) SELECT order_id,?,?,?,? FROM ProductOrder WHERE request_key=?',p.product_id,p.product_name,qty,p.current_price,key));break;
   }
   case 'order-status':{
    const o=s.orders.find(o=>o.order_id===Number(d.id));requireValue(o,'주문을 찾을 수 없습니다.');requireValue(o.order_status!=='취소','취소된 주문은 변경할 수 없습니다.');
    open(o.session_id);requireValue(d.status!=='처리중'||o.order_status==='접수','접수된 주문만 처리할 수 있습니다.');requireValue(['처리중','완료','취소'].includes(d.status),'주문 상태를 확인해 주세요.');add('UPDATE ProductOrder SET order_status=? WHERE order_id=?',d.status,o.order_id);break;
   }
   case 'member-save':{
    const name=str(d.member_name,'회원명',50),phone=str(d.phone,'연락처',30).replace(/[^0-9]/g,'');requireValue(/^0\d{8,10}$/.test(phone),'연락처는 0으로 시작하는 9~11자리 숫자로 입력해 주세요.');
    const status=d.member_status||'정상';requireValue(['정상','휴면','탈퇴'].includes(status),'회원 상태를 확인해 주세요.');
    if(d.id){const m=s.members.find(m=>m.member_id===Number(d.id));requireValue(m,'회원을 찾을 수 없습니다.');if(status==='탈퇴'){requireValue(!s.credits.some(c=>c.member_id===m.member_id&&balance(s,c)>0),'외상 잔액이 남아 있어 탈퇴할 수 없습니다.');requireValue(!s.sessions.some(x=>x.member_id===m.member_id&&!x.ended_at),'현재 이용 중인 회원은 탈퇴할 수 없습니다.');}add('UPDATE Member SET member_name=?,phone=?,member_status=? WHERE member_id=?',name,phone,status,m.member_id);}
    else add('INSERT INTO Member(member_name,phone,joined_at,member_status) VALUES(?,?,?,?)',name,phone,now,status);break;
   }
   case 'product-save':{
    const name=str(d.product_name,'상품명',100),category=str(d.category||'음료','상품 분류',20),price=num(d.current_price,'판매 가격');
    if(d.id){requireValue(s.products.some(p=>p.product_id===Number(d.id)),'상품을 찾을 수 없습니다.');add('UPDATE Product SET product_name=?,category=?,current_price=?,is_available=? WHERE product_id=?',name,category,price,d.is_available?1:0,Number(d.id));}
    else add('INSERT INTO Product(product_name,category,current_price,is_available) VALUES(?,?,?,1)',name,category,price);break;
   }
   case 'repay':{
    const c=s.credits.find(c=>c.credit_id===Number(d.credit_id));requireValue(c,'외상 내역을 찾을 수 없습니다.');const amount=num(d.amount,'상환 금액',1);
    requireValue(amount<=balance(s,c),'상환액은 남은 외상 잔액을 초과할 수 없습니다.');
    add('INSERT INTO CreditRepayment(credit_id,repayment_amount,repaid_at,payment_method,memo) VALUES(?,?,?,?,?)',c.credit_id,amount,now,method(d.method),String(d.memo||'').slice(0,255));break;
   }
   case 'table-save':{
    const t=s.tables.find(t=>t.table_id===Number(d.id));requireValue(t,'당구대를 찾을 수 없습니다.');requireValue(!s.sessions.some(x=>x.table_id===t.table_id&&!x.ended_at),'이용 중인 당구대 설정은 종료 후 변경해 주세요.');
    requireValue(['국제식 대대','일반 4구'].includes(d.table_type),'당구대 종류를 선택해 주세요.');
    add('UPDATE BilliardTable SET table_no=?,table_type=?,rate_per_10min=?,is_enabled=? WHERE table_id=?',num(d.table_no,'당구대 번호',1,999),d.table_type,num(d.rate_per_10min,'10분 요금'),d.is_enabled?1:0,t.table_id);break;
   }
   case 'settings':{
    requireValue(['floor10','ceil10','minute'].includes(d.rounding),'요금 계산 방식을 선택해 주세요.');
    add('UPDATE ShopSettings SET shop_name=?,rounding=?,minimum_fee=?,base_fee=? WHERE id=1',str(d.shop_name,'매장명',60),d.rounding,num(d.minimum_fee,'최소 이용료'),num(d.base_fee??s.settings.base_fee??0,'기본요금'));break;
   }
   default:fail('지원하지 않는 작업입니다.');
  }
 }
 try{await db.batch(q);}catch(e){
  if(await db.prepare('SELECT event_id FROM AuditEvent WHERE request_key=?').bind(key).first())return {ok:true,replayed:true};
  const msg=String(e?.message||e);
  if(msg.includes('stale_revision'))fail('다른 화면에서 데이터가 변경되었습니다. 최신 내용을 확인하고 다시 실행해 주세요.',409);
  if(msg.includes('UNIQUE'))fail('이미 등록된 연락처·당구대 번호 또는 처리된 이용 건입니다.',409);
  throw e;
 }
 return {ok:true};
}
