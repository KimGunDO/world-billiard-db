import {AppError,getState,runAction} from './service.mjs';
import {fee,orderTotal} from './domain.mjs';

export function tabletView(s,tableId){
 const table=s.tables.find(t=>t.table_id===Number(tableId));
 if(!table)throw new AppError('당구대를 찾을 수 없습니다.',404);
 const session=s.sessions.find(a=>a.table_id===table.table_id&&!a.ended_at);
 const game=session?s.games.find(g=>g.session_id===session.session_id):null;
 return {table,revision:s.settings?.revision,serverTime:s.serverTime,shopName:s.settings?.shop_name,
  rounding:s.settings?.rounding,minimumFee:s.settings?.minimum_fee,
  session:session?{session_id:session.session_id,started_at:session.started_at,stopped_at:session.stopped_at,
   applied_rounding:session.applied_rounding,applied_rate_per_10min:session.applied_rate_per_10min,
   applied_minimum_fee:session.applied_minimum_fee,usage_fee:fee(session,s.serverTime),order_total:orderTotal(s,session.session_id)}:null,
  game:game?{...game,players:JSON.parse(game.players_json),players_json:undefined}:null};
}

// Tablet input can only select these operations. Member, payment and settings data never leave this endpoint.
export async function tabletAction(db,body,actor){
 if(!['game-start','game-score','game-turn','game-end'].includes(body.action))throw new AppError('태블릿에서 허용하지 않는 작업입니다.',403);
 if(!Number.isSafeInteger(body.data?.table_id))throw new AppError('당구대를 확인해 주세요.');
 return runAction(db,body,actor);
}
