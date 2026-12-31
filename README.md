# Dalwa's Kitchen

A restaurant website where customers pick dishes and send their order on WhatsApp, with a private dashboard showing visits, popular dishes and orders.

| To change | Edit |
|---|---|
| WhatsApp number, address, opening hours, database connection | `config.js` |
| Dishes, prices, extras, sold out, photos | `menu.js` (photos go in `photos/`) |
| Kitchen videos (short, silent MP4) | `clips/` |
| Look and colours | `styles.css` |
| The bag, the rider, checkout street and chat | `order.js` |
| Animations, pepper heat, the bowl you load yourself and the game | `motion.js` (flying food pictures are in `photos/bits/`, the eight loading steps are `photos/load-0` to `load-7`) |

The dashboard is at `admin.html`. There you approve orders, open or close the shop, and change the menu. Dishes you edit there replace what is written in `menu.js`. It needs a free Supabase database.

## Connect the database

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to Authentication, then Users, then Add user. Enter your email and a long password. You will use these to log in to the dashboard.
3. In the Authentication settings, turn off new sign-ups. Strangers could not see your numbers anyway, but nobody else needs an account.
4. Open the SQL Editor, paste in `supabase/setup.sql`, put your email on the line marked CHANGE THIS, and run it.
5. Copy the project URL and the **publishable** key into `config.js`. Never use a key marked "secret" or "service_role".

## Good to know

- An order is recorded when someone taps "Order on WhatsApp". The site can't see whether they pressed send or paid, so approve an order in the dashboard once the payment arrives. Only approved orders count as sales.
- Customers can edit a WhatsApp message before sending it. Check the prices when you confirm.
- Customers' names, phone numbers and orders are stored in the database, where only your login can read them. Addresses and notes go only to WhatsApp. If a customer asks, use "Remove name and number" on the Customers page.
- The new order sound works while the dashboard is open on your screen.
- After changing to a newer version of `supabase/setup.sql`, run it again. It keeps everything already stored.
- Share links such as `?from=instagram` or `?from=flyer` to see where visitors come from.
- Never put passwords in these files. Everything here is public.
