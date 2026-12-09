ALTER TABLE public."ProductOrder" DROP CONSTRAINT order_status_value;
ALTER TABLE public."ProductOrder" ADD CONSTRAINT order_status_value CHECK(order_status IN ('접수','처리중','완료','취소'));
