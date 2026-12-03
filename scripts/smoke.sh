#!/usr/bin/env bash
# End-to-end smoke test for the HKG marketplace API.
# Usage: bash scripts/smoke.sh   (API must be running on :4000, DB seeded)
set -u
B="http://localhost:4000/api"
PASS=0; FAIL=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then echo "  PASS  $1 ($3)"; PASS=$((PASS+1));
  else echo "  FAIL  $1 (expected $2 got $3)"; FAIL=$((FAIL+1)); fi
}
jget() { python3 -c "import sys,json;d=json.load(sys.stdin);print($1)"; }

echo "== Health =="
check "health" 200 "$(curl -s -o /dev/null -w '%{http_code}' $B/health)"

echo "== Auth =="
CUST=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"identifier":"customer@hkg.in","password":"Customer@123"}')
CTOKEN=$(echo "$CUST" | jget "d['data']['accessToken']")
check "customer login" "True" "$([ -n "$CTOKEN" ] && echo True || echo False)"

ADMIN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"identifier":"admin@hkg.in","password":"Admin@123"}')
ATOKEN=$(echo "$ADMIN" | jget "d['data']['accessToken']")
check "admin login" "True" "$([ -n "$ATOKEN" ] && echo True || echo False)"

echo "== Catalog =="
check "products list" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$B/catalog/products?limit=2")"
check "suggest" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$B/catalog/products/suggest?q=dog")"

echo "== Cart & coupon =="
curl -s -o /dev/null -X DELETE $B/cart -H "Authorization: Bearer $CTOKEN"
PID=$(curl -s "$B/catalog/products?limit=1" | jget "d['data'][0]['id']")
PRICE=$(curl -s "$B/catalog/products?limit=1" | jget "d['data'][0]['price']")
QTY=$(python3 -c "import math;print(max(1,math.ceil(600/$PRICE)))")
curl -s -o /dev/null -X POST $B/cart/items -H "Authorization: Bearer $CTOKEN" -H 'Content-Type: application/json' -d "{\"productId\":\"$PID\",\"quantity\":$QTY}"
check "apply coupon" 200 "$(curl -s -o /dev/null -w '%{http_code}' -X POST $B/cart/coupon -H "Authorization: Bearer $CTOKEN" -H 'Content-Type: application/json' -d '{"code":"WELCOME10"}')"

echo "== Checkout (COD) =="
ADDR=$(curl -s $B/addresses -H "Authorization: Bearer $CTOKEN" | jget "d['data'][0]['id']")
ORD=$(curl -s -X POST $B/orders -H "Authorization: Bearer $CTOKEN" -H 'Content-Type: application/json' -d "{\"addressId\":\"$ADDR\",\"deliveryOption\":\"STANDARD\",\"paymentMethod\":\"COD\",\"couponCode\":\"WELCOME10\"}")
OID=$(echo "$ORD" | jget "d['data']['order']['id']")
check "checkout created order" "True" "$([ -n "$OID" ] && echo True || echo False)"
check "invoice pdf" 200 "$(curl -s -o /dev/null -w '%{http_code}' $B/orders/$OID/invoice -H "Authorization: Bearer $CTOKEN")"
check "cart emptied" 0 "$(curl -s $B/cart -H "Authorization: Bearer $CTOKEN" | jget "d['data']['count']")"

echo "== Prescription enforcement =="
RPID=$(curl -s "$B/catalog/products?limit=60" | jget "[p['id'] for p in d['data'] if p['requiresPrescription']][0]")
curl -s -o /dev/null -X POST $B/cart/items -H "Authorization: Bearer $CTOKEN" -H 'Content-Type: application/json' -d "{\"productId\":\"$RPID\",\"quantity\":1}"
check "rx checkout blocked without prescription" 400 "$(curl -s -o /dev/null -w '%{http_code}' -X POST $B/orders -H "Authorization: Bearer $CTOKEN" -H 'Content-Type: application/json' -d "{\"addressId\":\"$ADDR\",\"deliveryOption\":\"STANDARD\",\"paymentMethod\":\"COD\"}")"

echo "== Admin & RBAC =="
check "admin dashboard" 200 "$(curl -s -o /dev/null -w '%{http_code}' $B/admin/dashboard -H "Authorization: Bearer $ATOKEN")"
check "sales report" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$B/admin/reports/sales?period=monthly" -H "Authorization: Bearer $ATOKEN")"
check "customer blocked from admin (403)" 403 "$(curl -s -o /dev/null -w '%{http_code}' $B/admin/dashboard -H "Authorization: Bearer $CTOKEN")"

echo
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]