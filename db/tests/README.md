# Local SQL tests

Run the seller SQL against a throwaway Postgres 16 with Supabase stand-ins:

```sh
createdb nuqta_test
for f in db/tests/supabase-stubs.sql db/schema.sql db/hardening.sql db/quantity-discount.sql db/order-cancel.sql db/sellers.sql db/tests/sellers.test.sql db/seller-tools.sql db/tests/seller-tools.test.sql; do
  psql -v ON_ERROR_STOP=1 -q -d nuqta_test -f "$f" || break
done
```

The last line printed should be `ALL SELLER TESTS PASSED`. Then check the undo script:
`psql -d nuqta_test -f db/sellers-rollback.sql`.
