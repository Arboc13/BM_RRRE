-- Offline Club (OC63): four items leave the hamster shop: the headphones, the bunny slippers, the
-- purple cape and the bandana.
--
-- Whoever bought one gets the bănuți back: the purchase leaves the ledger, so the balance
-- (the sum of point_events) is what it would have been without it. A hamster wearing one loses it
-- (hamster_outfits.item_id cascades). The slots 'ears' and 'feet' stay valid in the database but
-- hold nothing now; the site no longer shows them (web/lib/shop/catalog.ts).
--
-- Item ids must still match web/lib/shop/catalog.ts (checked by web/lib/shop/shop.test.ts).

delete from public.point_events
 where reason = 'shop_purchase'
   and ref in ('ears-headphones', 'feet-bunny', 'back-purple-cape', 'neck-bandana');

delete from public.hamster_items
 where id in ('ears-headphones', 'feet-bunny', 'back-purple-cape', 'neck-bandana');
