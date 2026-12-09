import { sqliteTable, integer, text, uniqueIndex, check, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const settings = sqliteTable('ShopSettings', {
 id: integer('id').primaryKey(), shop_name: text('shop_name').notNull(), rounding: text('rounding').notNull(), minimum_fee: integer('minimum_fee').notNull().default(0), revision: integer('revision').notNull().default(0), created_at: text('created_at').notNull()
},t=>[check('single_shop',sql`${t.id}=1`),check('rounding_value',sql`${t.rounding} IN ('floor10','ceil10','minute')`),check('minimum_nonnegative',sql`${t.minimum_fee}>=0`)]);
export const members = sqliteTable('Member', {
 member_id: integer('member_id').primaryKey({autoIncrement:true}), member_name:text('member_name').notNull(), phone:text('phone').notNull().unique(), joined_at:text('joined_at').notNull(), member_status:text('member_status').notNull().default('정상')
},t=>[check('member_status_value',sql`${t.member_status} IN ('정상','휴면','탈퇴')`)]);
export const tables = sqliteTable('BilliardTable',{
 table_id:integer('table_id').primaryKey({autoIncrement:true}),table_no:integer('table_no').notNull().unique(),table_type:text('table_type').notNull(),rate_per_10min:integer('rate_per_10min').notNull(),is_enabled:integer('is_enabled').notNull().default(1)
},t=>[check('table_rate',sql`${t.rate_per_10min}>=0`),check('table_kind',sql`${t.table_type} IN ('국제식 대대','일반 4구')`)]);
export const sessions = sqliteTable('PlaySession',{
 session_id:integer('session_id').primaryKey({autoIncrement:true}),table_id:integer('table_id').notNull().references(()=>tables.table_id),member_id:integer('member_id').references(()=>members.member_id),started_at:text('started_at').notNull(),ended_at:text('ended_at'),stopped_at:text('stopped_at'),applied_rate_per_10min:integer('applied_rate_per_10min').notNull(),applied_rounding:text('applied_rounding').notNull(),applied_minimum_fee:integer('applied_minimum_fee').notNull(),usage_fee:integer('usage_fee'),settle_status:text('settle_status').notNull().default('미정산'),settle_method:text('settle_method')
},t=>[uniqueIndex('one_open_session_per_table').on(t.table_id).where(sql`${t.ended_at} IS NULL`),check('session_settle_status',sql`${t.settle_status} IN ('미정산','즉시결제','외상')`),check('session_fee',sql`${t.usage_fee} IS NULL OR ${t.usage_fee}>=0`),index('session_started').on(t.started_at)]);
export const products = sqliteTable('Product',{
 product_id:integer('product_id').primaryKey({autoIncrement:true}),product_name:text('product_name').notNull(),category:text('category').notNull(),current_price:integer('current_price').notNull(),is_available:integer('is_available').notNull().default(1)
},t=>[check('product_price',sql`${t.current_price}>=0`)]);
export const orders = sqliteTable('ProductOrder',{
 order_id:integer('order_id').primaryKey({autoIncrement:true}),session_id:integer('session_id').notNull().references(()=>sessions.session_id),ordered_at:text('ordered_at').notNull(),order_status:text('order_status').notNull().default('접수'),request_key:text('request_key').notNull().unique()
},t=>[check('order_status_value',sql`${t.order_status} IN ('접수','완료','취소')`),index('order_session').on(t.session_id)]);
export const items = sqliteTable('OrderItem',{
 order_item_id:integer('order_item_id').primaryKey({autoIncrement:true}),order_id:integer('order_id').notNull().references(()=>orders.order_id),product_id:integer('product_id').notNull().references(()=>products.product_id),product_name_snapshot:text('product_name_snapshot').notNull(),quantity:integer('quantity').notNull(),unit_price:integer('unit_price').notNull()
},t=>[uniqueIndex('one_product_per_order').on(t.order_id,t.product_id),check('quantity_positive',sql`${t.quantity}>0`),check('unit_price_nonnegative',sql`${t.unit_price}>=0`)]);
export const credits = sqliteTable('CreditAccount',{
 credit_id:integer('credit_id').primaryKey({autoIncrement:true}),session_id:integer('session_id').notNull().unique().references(()=>sessions.session_id),member_id:integer('member_id').notNull().references(()=>members.member_id),credit_amount:integer('credit_amount').notNull(),created_at:text('created_at').notNull(),memo:text('memo')
},t=>[check('credit_positive',sql`${t.credit_amount}>0`),index('credit_member').on(t.member_id)]);
export const repayments = sqliteTable('CreditRepayment',{
 repayment_id:integer('repayment_id').primaryKey({autoIncrement:true}),credit_id:integer('credit_id').notNull().references(()=>credits.credit_id),repayment_amount:integer('repayment_amount').notNull(),repaid_at:text('repaid_at').notNull(),payment_method:text('payment_method').notNull(),memo:text('memo')
},t=>[check('repayment_positive',sql`${t.repayment_amount}>0`),index('repayment_credit').on(t.credit_id)]);
export const payments = sqliteTable('Payment',{
 payment_id:integer('payment_id').primaryKey({autoIncrement:true}),session_id:integer('session_id').notNull().unique().references(()=>sessions.session_id),amount:integer('amount').notNull(),method:text('method').notNull(),paid_at:text('paid_at').notNull()
},t=>[check('payment_nonnegative',sql`${t.amount}>=0`)]);
export const audit = sqliteTable('AuditEvent',{
 event_id:integer('event_id').primaryKey({autoIncrement:true}),request_key:text('request_key').notNull().unique(),action:text('action').notNull(),actor_id:text('actor_id').notNull(),created_at:text('created_at').notNull(),expected_revision:integer('expected_revision').notNull(),detail:text('detail').notNull()
});

export const games=sqliteTable('Game',{
 game_id:integer('game_id').primaryKey({autoIncrement:true}),session_id:integer('session_id').notNull().unique().references(()=>sessions.session_id),players_json:text('players_json').notNull(),current_player:integer('current_player').notNull().default(0),inning:integer('inning').notNull().default(1),version:integer('version').notNull().default(0),ended_at:text('ended_at'),created_at:text('created_at').notNull()
},t=>[check('player_range',sql`${t.current_player} BETWEEN 0 AND 3`),check('inning_positive',sql`${t.inning}>0`)]);
export const scoreEvents=sqliteTable('ScoreEvent',{
 event_id:integer('event_id').primaryKey({autoIncrement:true}),game_id:integer('game_id').notNull().references(()=>games.game_id),request_key:text('request_key').notNull().unique(),player_index:integer('player_index').notNull(),delta:integer('delta').notNull(),created_at:text('created_at').notNull()
},t=>[check('score_delta',sql`${t.delta} IN (-1,1)`)]);
