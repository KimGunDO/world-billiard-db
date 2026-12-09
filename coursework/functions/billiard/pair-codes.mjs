export async function createPairCodes(tableIds,tables,now=Date.now()){
 if(!Array.isArray(tableIds)||!tableIds.length||tableIds.length>100||tableIds.some(id=>!Number.isSafeInteger(id)||!tables.some(t=>t.table_id===id)))throw new Error('연결할 당구대를 선택해 주세요.');
 const expires_at=new Date(now+600000).toISOString();
 return Promise.all([...new Set(tableIds)].map(async table_id=>{
 const code=Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
 const code_hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {table_id,code,code_hash,expires_at};
 }));
}
