import {useEffect,useRef,useState,ReactNode} from 'react';
import {ShoppingBasket,LayoutGrid} from 'lucide-react';
import TableOrders from './table-orders';
type Row=Record<string,any>;
export default function TableCardPanel({tableId,orders,items,busy,onStatus,onCancel,children}:{tableId:number,orders:Row[],items:Row[],busy:boolean,onStatus:(id:number,status:string)=>void,onCancel:(order:Row)=>void,children:ReactNode}){
 const [selected,setSelected]=useState(orders.length?'orders':'table');
 const signature=orders.map(o=>o.order_id).join(','),seen=useRef(new Set(orders.map(o=>o.order_id)));
 useEffect(()=>{const ids=signature?signature.split(',').map(Number):[];if(ids.some(id=>!seen.current.has(id)))setSelected('orders');if(!ids.length)setSelected('table');seen.current=new Set(ids);},[signature]);
 const tabs=[['table','당구대'],['orders',`주문 ${orders.length}`]] as const;
 return <div className="table-card-panel"><div className="card-panel-tabs" role="tablist" aria-label={`${tableId}번 당구대 정보`}>{tabs.map(([id,label],i)=><button key={id} role="tab" id={`table-${tableId}-tab-${id}`} aria-controls={`table-${tableId}-panel`} aria-selected={selected===id} tabIndex={selected===id?0:-1} className={id==='orders'&&orders.length?'pending-tab':''} onClick={()=>setSelected(id)} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-i;setSelected(tabs[next][0]);(e.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus();}}}>{id==='orders'?<ShoppingBasket size={14}/>:<LayoutGrid size={14}/>} {label}</button>)}</div><div className="card-panel-content" role="tabpanel" id={`table-${tableId}-panel`} aria-labelledby={`table-${tableId}-tab-${selected}`} tabIndex={0}>{selected==='table'?children:orders.length?<TableOrders orders={orders} items={items} busy={busy} onStatus={onStatus} onCancel={onCancel}/>:<p className="card-no-orders">처리할 주문이 없습니다.</p>}</div></div>;
}
