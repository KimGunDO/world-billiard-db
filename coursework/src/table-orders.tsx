import {ShoppingBasket,Check} from 'lucide-react';
import {money} from './lib/domain.mjs';
type Row=Record<string,any>;
export default function TableOrders({orders,items,busy,onStatus,onCancel}:{orders:Row[],items:Row[],busy:boolean,onStatus:(id:number,status:string)=>void,onCancel:(order:Row)=>void}){
 if(!orders.length)return null;
 return <section tabIndex={0} className="table-orders" aria-label="처리할 상품 주문">{orders.map(o=>{
 const lines=items.filter(i=>i.order_id===o.order_id);
 return <article key={o.order_id} className="table-order-item"><header><b><ShoppingBasket size={15}/>주문 #{o.order_id}</b><span>{o.order_status==='접수'?'새 주문':'제공 대기'}</span></header><ul>{lines.map(i=><li key={i.order_item_id??i.product_id}><span>{i.product_name_snapshot}</span><b>{i.quantity}개</b></li>)}</ul><div className="order-line-total">합계 <strong>{money(lines.reduce((sum,i)=>sum+i.quantity*i.unit_price,0))}</strong></div><div className="table-order-actions"><button className="cancel-table-order" disabled={busy} onClick={()=>onCancel(o)}>주문 취소</button><button disabled={busy} onClick={()=>onStatus(o.order_id,'완료')}><Check size={16}/>제공 완료</button></div></article>;
 })}</section>;
}
