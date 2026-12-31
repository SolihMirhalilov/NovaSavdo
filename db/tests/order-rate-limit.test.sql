-- Checks for db/order-rate-limit.sql. Last line: ALL ORDER LIMIT TESTS PASSED.
do $$
declare i int; ok boolean := false;
begin
  for i in 1..5 loop
    insert into orders(customer_name, phone, total) values ('Test Buyer', '+998901112233', 1000);
  end loop;
  begin
    insert into orders(customer_name, phone, total) values ('Test Buyer', '+998901112233', 1000);
  exception when others then ok := sqlerrm = 'too_many_orders';
  end;
  assert ok, 'the 6th order from one number in an hour is refused';
  insert into orders(customer_name, phone, total) values ('Test Buyer', '+998910000000', 1000); -- another number is fine
  update orders set created_at = now() - interval '2 hours' where phone like '%111%';
  insert into orders(customer_name, phone, total) values ('Test Buyer', '+998901112233', 1000); -- an hour later it's fine
end $$;
select 'ALL ORDER LIMIT TESTS PASSED';
