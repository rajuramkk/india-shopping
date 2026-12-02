# India Shopping – पूरा प्रोजेक्ट

यह ZIP आपकी पुरानी वेबसाइट के स्थान पर नया responsive ecommerce frontend + admin panel देती है।

## GitHub पर कौन-सी फाइलें बदलनी हैं
ZIP खोलकर ये फाइलें अपने GitHub repository `rajuramkk/india-shopping` की `main` branch में इसी path पर रखें:
- `package.json`
- `server.js`
- `.env.example`
- `public/index.html`
- `public/app.js`
- `public/style.css`

`README-HI.md` भी रख सकते हैं।

## Render सेटिंग
- Build Command: `npm install`
- Start Command: `npm start`
- Environment: `NODE_VERSION=22.22.0`
- `SESSION_SECRET` में लंबा random secret रखें।
- `ADMIN_EMAIL` और `ADMIN_PASSWORD` अपने अनुसार सेट करें। डिफॉल्ट पासवर्ड को बदलना जरूरी है।

## Admin खोलना
वेबसाइट पर Account → Admin Panel। Admin account से लॉगिन करें।
Admin Panel में Dashboard, Products, Banners, Home Page, Design/Colors, Categories, Orders, Customers और Store Settings हैं।

## प्रोडक्ट फोटो
अभी फोटो URL से लगती है। किसी सार्वजनिक image URL का इस्तेमाल करें। मोबाइल से सीधे फाइल upload की सुविधा इस संस्करण में नहीं है।

## पेमेंट
इस संस्करण में Cash on Delivery काम करता है। UPI/Card/Netbanking के लिए Razorpay merchant account और server-side order creation/signature verification जोड़ना बाकी है। बिना API keys के ऑनलाइन भुगतान चालू नहीं है।

## महत्वपूर्ण सीमाएँ
- Render Free की local SQLite storage restart/redeploy पर मिट सकती है। स्थायी orders/products के लिए persistent disk या managed database लगाएँ और नियमित backup रखें।
- यह शुरुआती कार्यशील आधार है; सार्वजनिक बिक्री से पहले SSL, database persistence, rate limiting, payment gateway verification, privacy/return policies और order-stock tests जरूर करें।
- बाहरी Amazon/Flipkart link तभी दिखेगा जब Product में सही `https://` link दिया होगा।
