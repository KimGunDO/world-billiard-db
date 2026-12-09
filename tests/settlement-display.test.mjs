import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sessionSettlement} from '../coursework/src/lib/domain.mjs';

test('historical credit settlement shows current unpaid, partial and paid status',()=>{
 const session={session_id:18,settle_status:'외상',ended_at:'2026-12-08T04:20:47Z'};
 const state={credits:[{credit_id:3,session_id:18,credit_amount:16400}],repayments:[]};
 assert.equal(sessionSettlement(state,session).label,'외상 미상환');
 state.repayments.push({credit_id:3,repayment_amount:5000});
 assert.equal(sessionSettlement(state,session).label,'외상 부분 상환');
 assert.equal(sessionSettlement(state,session).remaining,11400);
 state.repayments.push({credit_id:99,repayment_amount:11400});
 assert.equal(sessionSettlement(state,session).remaining,11400);
 state.repayments.push({credit_id:3,repayment_amount:11400});
 assert.equal(sessionSettlement(state,session).label,'외상 완납');
 assert.equal(sessionSettlement(state,session).remaining,0);
 assert.equal(session.settle_status,'외상');
});

test('missing ledger is not shown as paid, cash and pending sessions retain their status',()=>{
 const state={credits:[],repayments:[]};
 assert.equal(sessionSettlement(state,{session_id:1,settle_status:'외상'}).label,'외상 · 내역 확인 필요');
 assert.equal(sessionSettlement(state,{settle_status:'즉시결제',settle_method:'현금',ended_at:'2026-12-08'}).label,'현금');
 assert.equal(sessionSettlement(state,{settle_status:'미정산',stopped_at:'2026-12-08'}).label,'정산 대기');
});
