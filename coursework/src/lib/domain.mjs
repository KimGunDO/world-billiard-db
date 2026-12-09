export const money = n => new Intl.NumberFormat('ko-KR').format(n || 0)+'원';
export const kstDay = (value=Date.now()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function fee(session, now=Date.now()) {
 const elapsed=Math.max(0,new Date(session.ended_at || session.stopped_at || now).getTime()-new Date(session.started_at).getTime());
 const rate=session.applied_rate_per_10min;
 const value=session.applied_rounding==='floor10'?Math.floor(elapsed/600000)*rate:session.applied_rounding==='ceil10'?Math.ceil(elapsed/600000)*rate:Math.floor(Math.floor(elapsed/60000)*rate/10);
 return Math.max(session.applied_minimum_fee || 0,(session.applied_base_fee || 0)+value);
}
export function orderTotal(state,sessionId){
 const orders=new Set(state.orders.filter(o=>o.session_id===sessionId&&o.order_status!=='취소').map(o=>o.order_id));
 return state.items.filter(i=>orders.has(i.order_id)).reduce((a,i)=>a+i.quantity*i.unit_price,0);
}
export const balance = (s,c) => c.credit_amount-s.repayments.filter(r=>r.credit_id===c.credit_id).reduce((a,r)=>a+r.repayment_amount,0);
export const roundingLabels={floor10:'10분 단위 내림',ceil10:'10분 단위 올림',minute:'분 단위 (1원 미만 내림)'};

// Older tablet credit settlements may only have the member on CreditAccount.
export const sessionMemberId=(state,session)=>session.member_id ?? state.credits.find(c=>c.session_id===session.session_id)?.member_id ?? null;
export const memberSessions=(state,memberId)=>state.sessions.filter(a=>sessionMemberId(state,a)===memberId);

// Settlement method is historical; repayment status is derived from the current ledger.
export function sessionSettlement(state, session) {
 if(session.settle_status!=='외상') return {label:session.ended_at?(session.settle_method||session.settle_status):(session.stopped_at?'정산 대기':'이용 중'),tone:session.ended_at?'green':'gray',credit:null,remaining:null};
 const credit=state.credits.find(c=>c.session_id===session.session_id);
 if(!credit) return {label:'외상 · 내역 확인 필요',tone:'amber',credit:null,remaining:null};
 const remaining=balance(state,credit);
 return {label:remaining<=0?'외상 완납':remaining<credit.credit_amount?'외상 부분 상환':'외상 미상환',tone:remaining<=0?'green':'amber',credit,remaining};
}
