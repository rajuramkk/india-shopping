require("dotenv").config();
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const Razorpay = require("razorpay");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");

const app = express();
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT || 3000);
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
const db = new Database(path.join(dataDir, "india-shopping.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 phone TEXT, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS categories (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '',
 category_id INTEGER, price REAL NOT NULL, mrp REAL DEFAULT 0, stock INTEGER DEFAULT 0,
 image TEXT DEFAULT '', featured INTEGER DEFAULT 0, active INTEGER DEFAULT 1,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(category_id) REFERENCES categories(id)
);
CREATE TABLE IF NOT EXISTS orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, customer_name TEXT NOT NULL,
 email TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL,
 state TEXT NOT NULL, pincode TEXT NOT NULL, subtotal REAL NOT NULL, shipping REAL NOT NULL,
 total REAL NOT NULL, payment_method TEXT NOT NULL, payment_status TEXT DEFAULT 'Pending',
 order_status TEXT DEFAULT 'Placed', razorpay_order_id TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS order_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, product_id INTEGER,
 product_name TEXT NOT NULL, price REAL NOT NULL, quantity INTEGER NOT NULL,
 FOREIGN KEY(order_id) REFERENCES orders(id), FOREIGN KEY(product_id) REFERENCES products(id)
);
`);
// Add external shopping link column
const productColumns = db.prepare("PRAGMA table_info(products)").all();
if (!productColumns.some(c => c.name === "buy_url")) {
  db.exec("ALTER TABLE products ADD COLUMN buy_url TEXT DEFAULT ''");
}
const count = db.prepare("SELECT COUNT(*) n FROM categories").get().n;
if (!count) {
  const ins = db.prepare("INSERT INTO categories(name,slug) VALUES(?,?)");
  ["Electronics","Fashion","Home & Living","Beauty","Sports","Toys","Books","Grocery"].forEach(n => ins.run(n,n.toLowerCase().replace(/[^a-z]+/g,"-")));
}
const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
if (!db.prepare("SELECT id FROM users WHERE email=?").get(adminEmail)) {
  const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "ChangeMe123!", 10);
  db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')")
    .run(process.env.ADMIN_NAME || "Store Admin", adminEmail, hash);
}
const productCount = db.prepare("SELECT COUNT(*) n FROM products").get().n;
if (!productCount) {
  const cats = Object.fromEntries(db.prepare("SELECT id,name FROM categories").all().map(c => [c.name,c.id]));
  const seed = [
    ["Wireless Headphones","Comfortable wireless headphones with rich sound.", "Electronics",2499,3499,30,"https://images.unsplash.com/photo-150 audio?auto=format&fit=crop&w=600&q=80",1],
    ["Smart Watch","Fitness tracking and smart notifications.", "Electronics",4499,5999,22,"https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",1],
    ["Everyday T-Shirt","Soft cotton everyday T-shirt.", "Fashion",799,999,50,"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",1],
    ["Travel Backpack","Durable backpack for work and travel.", "Fashion",1499,1999,18,"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80",1],
    ["Coffee Maker","Brew fresh coffee at home.", "Home & Living",3499,4299,12,"https://images.unsplash.com/photo-151 trong?auto=format&fit=crop&w=600&q=80",0],
    ["Running Shoes","Lightweight shoes for daily training.", "Sports",2999,3999,25,"https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80",0]
  ];
  const insert = db.prepare("INSERT INTO products(name,description,category_id,price,mrp,stock,image,featured) VALUES(?,?,?,?,?,?,?,?)");
  for (const p of seed) insert.run(p[0],p[1],cats[p[2]],p[3],p[4],p[5],p[6].replace("https://images.unsplash.com/photo-150 audio","https://images.unsplash.com/photo-1505740420928-5e560c06d30e").replace("https://images.unsplash.com/photo-151 trong","https://images.unsplash.com/photo-1495474472287-4d71bcdd2085"),p[7]);
}

app.use(express.json({limit:"1mb"}));
app.use(express.urlencoded({extended:true}));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave:false, saveUninitialized:false,
  cookie:{ httpOnly:true, sameSite:"lax", secure: process.env.NODE_ENV === "production", maxAge: 7*24*60*60*1000 }
}));
app.use(express.static(path.join(__dirname,"public")));

const safeUser = u => u ? ({id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role}) : null;
function auth(req,res,next){ if(!req.session.user) return res.status(401).json({error:"Please login first"}); next(); }
function admin(req,res,next){ if(!req.session.user || req.session.user.role!=="admin") return res.status(403).json({error:"Admin access required"}); next(); }
function validEmail(s){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s||"")); }

app.get("/api/config",(req,res)=>res.json({user:safeUser(req.session.user),razorpayEnabled:!!(process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET),currency:"INR"}));
app.get("/api/categories",(req,res)=>res.json(db.prepare("SELECT * FROM categories ORDER BY name").all()));
app.get("/api/products",(req,res)=>{
 const {q,category,featured} = req.query; let sql="SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1"; const args=[];
 if(q){sql+=" AND (p.name LIKE ? OR p.description LIKE ?)";args.push(`%${q}%`,`%${q}%`);}
 if(category){sql+=" AND c.slug=?";args.push(category);}
 if(featured==="1") sql+=" AND p.featured=1";
 sql+=" ORDER BY p.featured DESC,p.id DESC";
 res.json(db.prepare(sql).all(...args));
});
app.get("/api/products/:id",(req,res)=>{const p=db.prepare("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.active=1").get(req.params.id); if(!p)return res.status(404).json({error:"Product not found"});res.json(p);});

app.post("/api/register",async(req,res)=>{
 const {name,email,password,phone}=req.body;
 if(!name||!validEmail(email)||String(password||"").length<8) return res.status(400).json({error:"Name, valid email and password (8+ characters) are required"});
 try {const hash=await bcrypt.hash(password,10);const r=db.prepare("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)").run(name.trim(),email.toLowerCase(),phone||"",hash);req.session.user=safeUser(db.prepare("SELECT * FROM users WHERE id=?").get(r.lastInsertRowid));res.json({user:req.session.user});}
 catch(e){res.status(409).json({error:"This email is already registered"});}
});
app.post("/api/login",async(req,res)=>{
 const u=db.prepare("SELECT * FROM users WHERE email=?").get(String(req.body.email||"").toLowerCase());
 if(!u||!(await bcrypt.compare(String(req.body.password||""),u.password_hash))) return res.status(401).json({error:"Incorrect email or password"});
 req.session.user=safeUser(u);res.json({user:req.session.user});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me",(req,res)=>res.json({user:safeUser(req.session.user)}));
app.put("/api/profile", auth, (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();

  if (name.length < 2) {
    return res.status(400).json({ error: "Please enter your name" });
  }

  if (phone && !/^[0-9+\-\s]{10,15}$/.test(phone)) {
    return res.status(400).json({ error: "Enter a valid phone number" });
  }

  db.prepare("UPDATE users SET name=?, phone=? WHERE id=?")
    .run(name, phone, req.session.user.id);

  const user = safeUser(
    db.prepare("SELECT * FROM users WHERE id=?").get(req.session.user.id)
  );

  req.session.user = user;
  res.json({ user });
});
function makeOrder(body,userId,method,razorpayOrderId=null){
 const {items,customer}=body;
 if(!Array.isArray(items)||!items.length) throw new Error("Your cart is empty");
 const required=["name","email","phone","address","city","state","pincode"];
 if(!customer||required.some(k=>!String(customer[k]||"").trim())) throw new Error("Please complete all delivery details");
 if(!validEmail(customer.email)) throw new Error("Enter a valid email address");
 const lines=[]; let subtotal=0;
 for(const item of items){
   const p=db.prepare("SELECT * FROM products WHERE id=? AND active=1").get(Number(item.id));
   const qty=Math.max(1,Math.min(99,Number(item.quantity)||1));
   if(!p||p.stock<qty) throw new Error(`Not enough stock for ${p?.name||"a product"}`);
   lines.push({p,qty});subtotal+=p.price*qty;
 }
 const shipping=subtotal>=499?0:49,total=Number((subtotal+shipping).toFixed(2));
 const insert=db.prepare(`INSERT INTO orders(user_id,customer_name,email,phone,address,city,state,pincode,subtotal,shipping,total,payment_method,razorpay_order_id)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`);
 const result=insert.run(userId||null,customer.name,customer.email,customer.phone,customer.address,customer.city,customer.state,customer.pincode,subtotal,shipping,total,method,razorpayOrderId);
 const orderId=result.lastInsertRowid;
 const itemInsert=db.prepare("INSERT INTO order_items(order_id,product_id,product_name,price,quantity) VALUES(?,?,?,?,?)");
 const stockUpdate=db.prepare("UPDATE products SET stock=stock-? WHERE id=?");
 for(const l of lines){itemInsert.run(orderId,l.p.id,l.p.name,l.p.price,l.qty);stockUpdate.run(l.qty,l.p.id);}
 return {orderId,subtotal,shipping,total};
}
app.post("/api/orders", (req,res)=>{
 try {const result=makeOrder(req.body,req.session.user?.id,"COD");res.json({...result,paymentStatus:"Pending",message:"Order placed successfully"});}
 catch(e){res.status(400).json({error:e.message});}
});
app.get("/api/orders",auth,(req,res)=>{
 const orders=db.prepare("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC").all(req.session.user.id);
 const getItems=db.prepare("SELECT * FROM order_items WHERE order_id=?");
 res.json(orders.map(o=>({...o,items:getItems.all(o.id)})));
});
app.post("/api/payments/create-order",async(req,res)=>{
 try{
   if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({error:"Online payments are not configured. Add Razorpay keys in .env"});
   const items=req.body.items||[];let subtotal=0;
   for(const i of items){const p=db.prepare("SELECT price,stock FROM products WHERE id=? AND active=1").get(Number(i.id));const qty=Math.max(1,Number(i.quantity)||1);if(!p||p.stock<qty)throw new Error("Product unavailable or stock is insufficient");subtotal+=p.price*qty;}
   const shipping=subtotal>=499?0:49,total=Math.round((subtotal+shipping)*100);
   const rz=new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
   const order=await rz.orders.create({amount:total,currency:"INR",receipt:"is_"+Date.now()});
   res.json({id:order.id,amount:order.amount,currency:order.currency,key:process.env.RAZORPAY_KEY_ID});
 }catch(e){res.status(400).json({error:e.message||"Unable to create payment"});}
});
app.post("/api/payments/verify",async(req,res)=>{
 try{
   const {razorpay_order_id,razorpay_payment_id,razorpay_signature,items,customer}=req.body;
   const expected=crypto.createHmac("sha256",process.env.RAZORPAY_KEY_SECRET||"").update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
   if(!process.env.RAZORPAY_KEY_SECRET||expected!==razorpay_signature)return res.status(400).json({error:"Payment verification failed"});
   const result=makeOrder({items,customer},req.session.user?.id,"Online",razorpay_order_id);
   db.prepare("UPDATE orders SET payment_status='Paid' WHERE id=?").run(result.orderId);
   res.json({...result,paymentStatus:"Paid",message:"Payment successful and order placed"});
 }catch(e){res.status(400).json({error:e.message});}
});

app.get("/api/admin/stats",admin,(req,res)=>{
 const sales=db.prepare("SELECT COALESCE(SUM(total),0) total,COUNT(*) orders FROM orders").get();
 const customers=db.prepare("SELECT COUNT(*) n FROM users WHERE role='customer'").get().n;
 const products=db.prepare("SELECT COUNT(*) n FROM products WHERE active=1").get().n;
 res.json({sales:sales.total,orders:sales.orders,customers,products});
});
app.get("/api/admin/products",admin,(req,res)=>res.json(db.prepare("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.id DESC").all()));
app.post("/api/admin/products", admin, (req, res) => {
  const p = req.body;

  if (!p.name || Number(p.price) < 0) {
    return res.status(400).json({error:"Product name and valid price are required"});
  }

  const r = db.prepare(`
    INSERT INTO products
    (name,description,category_id,price,mrp,stock,image,buy_url,featured,active)
    VALUES(?,?,?,?,?,?,?,?,?,1)
  `).run(
    p.name,
    p.description || "",
    p.category_id || null,
    Number(p.price),
    Number(p.mrp) || Number(p.price),
    Number(p.stock) || 0,
    p.image || "",
    p.buy_url || "",
    p.featured ? 1 : 0
  );

  res.json({id:r.lastInsertRowid});
});

app.put("/api/admin/products/:id",admin,(req,res)=>{
  const p=req.body;

  db.prepare(`
    UPDATE products SET
    name=?,description=?,category_id=?,price=?,mrp=?,
    stock=?,image=?,buy_url=?,featured=?,active=?
    WHERE id=?
  `).run(
    p.name,
    p.description||"",
    p.category_id||null,
    Number(p.price),
    Number(p.mrp)||Number(p.price),
    Number(p.stock)||0,
    p.image||"",
    p.buy_url||"",
    p.featured?1:0,
    p.active===false?0:1,
    req.params.id
  );

  res.json({ok:true});
});
app.delete("/api/admin/products/:id",admin,(req,res)=>{db.prepare("UPDATE products SET active=0 WHERE id=?").run(req.params.id);res.json({ok:true});});
app.get("/api/admin/orders",admin,(req,res)=>res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC").all()));
app.patch("/api/admin/orders/:id",admin,(req,res)=>{
 const allowed=["Placed","Confirmed","Packed","Shipped","Delivered","Cancelled"];
 if(!allowed.includes(req.body.status))return res.status(400).json({error:"Invalid order status"});
 db.prepare("UPDATE orders SET order_status=? WHERE id=?").run(req.body.status,req.params.id);res.json({ok:true});
});
app.get("/api/admin/categories",admin,(req,res)=>res.json(db.prepare("SELECT * FROM categories ORDER BY name").all()));
app.post("/api/admin/categories",admin,(req,res)=>{
 const name=String(req.body.name||"").trim();if(!name)return res.status(400).json({error:"Category name required"});
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 try{const r=db.prepare("INSERT INTO categories(name,slug) VALUES(?,?)").run(name,slug);res.json({id:r.lastInsertRowid});}catch(e){res.status(409).json({error:"Category already exists"});}
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`India Shopping running at http://localhost:${PORT}`));
