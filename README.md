# India Shopping — E-Commerce Website

A runnable bilingual (Hindi/English) e-commerce starter built with Node.js, Express and SQLite.

## Included
- Responsive storefront inspired by the reference layout
- Product search and category browsing
- Shopping cart stored in the browser
- Customer registration/login and order history
- COD checkout
- Razorpay online checkout integration (UPI, cards and net banking depend on the merchant's Razorpay account and enabled methods)
- Admin dashboard, product/category management, stock and order-status management
- SQLite database created automatically in `data/`

## Requirements
- Node.js 18 or newer
- Internet access for installing dependencies and loading remote product images / Razorpay Checkout

## Run locally
1. Extract the ZIP.
2. Open a terminal in the `india-shopping` folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Change `SESSION_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
6. Run `npm start`.
7. Open `http://localhost:3000`.

Default local admin credentials if you do not change `.env`:
- Email: `admin@example.com`
- Password: `ChangeMe123!`

**Change these before exposing the site to the internet.**

## Enable online payments
1. Create/verify a merchant account with Razorpay.
2. Add your test or live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `.env`.
3. Restart the server.
4. Test with Razorpay test mode before switching to live keys.

Never put the Razorpay secret in frontend code or share it publicly. UPI/cards/net banking availability is subject to Razorpay account activation and applicable eligibility.

## Production deployment checklist
This ZIP is a functional starter, not a managed/hosted store. Before public launch:
- Deploy on a Node.js host with HTTPS.
- Use a persistent disk or managed database; SQLite is suitable for a small single-instance store, while larger stores should move to PostgreSQL/MySQL.
- Configure secure session storage (Redis/database), rate limiting, CSRF protection, backups and monitoring.
- Add shipping-provider integration, email/SMS/WhatsApp notifications, return/refund workflows and GST-compliant invoice settings as needed.
- Add your real logo, product photos, policies, support contacts and verified business details.
- Review privacy, consumer-protection, tax and payment compliance with qualified professionals.

## Notes
- Seed products use sample images and sample stock/prices. Replace them from Admin → Products.
- Newsletter currently gives a local confirmation only; connect an email marketing provider to collect and manage subscriptions.
- The displayed 7-day return policy is placeholder copy; replace it with your actual policy before launch.
- The app stores customer and order details. Secure the server and database appropriately.
