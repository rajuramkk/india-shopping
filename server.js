require("dotenv").config();
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({limit:"2mb"}));
app.use(express.urlencoded({extended:true}));
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, {recursive:true});
const db = new Database(path.join(dataDir, "india-shopping.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 phone TEXT DEFAULT '', password_hash TEXT NOT NULL, role TEXT DEFAULT 'customer',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '',
 category TEXT DEFAULT 'General', price REAL NOT NULL DEFAULT 0, mrp REAL DEFAULT 0,
 stock INTEGER DEFAULT 0, image TEXT DEFAULT '', buy_url TEXT DEFAULT '',
 featured INTEGER DEFAULT 0, active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS categories(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, image TEXT DEFAULT '', active INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders(
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, customer_name TEXT NOT NULL,
 email TEXT DEFAULT '', phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL,
 state TEXT DEFAULT '', pincode TEXT NOT NULL, items_json TEXT NOT NULL, subtotal REAL NOT NULL,
 shipping REAL DEFAULT 0, total REAL NOT NULL, payment_method TEXT DEFAULT 'COD',
 payment_status TEXT DEFAULT 'Pending', order_status TEXT DEFAULT 'Placed',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS banners(
 id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT DEFAULT '', subtitle TEXT DEFAULT '',
 image TEXT DEFAULT '', link TEXT DEFAULT '', active INTEGER DEFAULT 1, sort_order INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS addresses(
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, full_name TEXT NOT NULL,
 phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL,
 pincode TEXT NOT NULL, is_default INTEGER DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
`);

// Migrate the earlier India Shopping database without deleting existing records.
function addColumnIfMissing(table, column, definition) {
 const cols = db.prepare(`PRAGMA table_info(${table})`).all();
 if (!cols.some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumnIfMissing("products", "buy_url", "TEXT DEFAULT ''");
addColumnIfMissing("products", "category", "TEXT DEFAULT 'General'");
addColumnIfMissing("orders", "items_json", "TEXT DEFAULT '[]'");
addColumnIfMissing("categories", "image", "TEXT DEFAULT ''");
addColumnIfMissing("categories", "active", "INTEGER DEFAULT 1");
const categoryCols = db.prepare("PRAGMA table_info(categories)").all();
const hasSlug = categoryCols.some(c => c.name === "slug");
if (hasSlug) {
 const insertCategory = db.prepare("INSERT OR IGNORE INTO categories(name,slug) VALUES(?,?)");
 for (const n of ["Electronics","Fashion","Home & Living","Beauty","Sports","Books","Grocery","Toys"]) {
  insertCategory.run(n,n.toLowerCase().replace(/[^a-z]+/g,"-"));
 }
} else {
 const insertCategory = db.prepare("INSERT INTO categories(name) VALUES(?)");
 for (const n of ["Electronics","Fashion","Home & Living","Beauty","Sports","Books","Grocery","Toys"]) {
  if (!db.prepare("SELECT id FROM categories WHERE name=?").get(n)) insertCategory.run(n);
 }
}
if (db.prepare("PRAGMA table_info(products)").all().some(c => c.name === "category_id")) {
 db.prepare(`UPDATE products SET category=COALESCE(
  (SELECT name FROM categories WHERE categories.id=products.category_id), 'General'
 ) WHERE category IS NULL OR category='' OR category='General'`).run();
}

function setting(k, fallback="") {
 const row = db.prepare("SELECT value FROM settings WHERE key=?").get(k);
 return row ? row.value : fallback;
}
function setSetting(k,v) {
 db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k,String(v ?? ""));
}
const defaults = {
 store_name:"India Shopping", tagline:"आपकी अपनी ऑनलाइन शॉपिंग", logo_text:"IS",
 primary_color:"#ef6b35", secondary_color:"#172b47", announcement:"India Shopping में आपका स्वागत है",
 hero_title:"हर जरूरत की खरीदारी, एक ही जगह", hero_subtitle:"बेहतरीन प्रोडक्ट और शानदार कीमतें।",
 hero_image:"https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1200&q=85",
 hero_button:"अभी खरीदारी करें", support_phone:"", support_email:"", shipping_charge:"0",
 free_shipping_min:"499", currency:"₹", language:"hi", footer_text:"India Shopping – आपकी अपनी ऑनलाइन शॉपिंग"
};
for (const [k,v] of Object.entries(defaults)) if (setting(k) === "") setSetting(k,v);

if (!db.prepare("SELECT id FROM users WHERE email=?").get((process.env.ADMIN_EMAIL||"admin@example.com").toLowerCase())) {
 const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "ChangeMe123!", 10);
 db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')")
   .run(process.env.ADMIN_NAME||"Store Admin",(process.env.ADMIN_EMAIL||"admin@example.com").toLowerCase(),hash);
}
if (!db.prepare("SELECT COUNT(*) n FROM categories").get().n) {
 const ins=db.prepare("INSERT INTO categories(name) VALUES(?)");
 ["Electronics","Fashion","Home & Living","Beauty","Sports","Books","Grocery","Toys"].forEach(x=>ins.run(x));
}
if (!db.prepare("SELECT COUNT(*) n FROM products").get().n) {
 const ins=db.prepare("INSERT INTO products(name,description,category,price,mrp,stock,image,featured) VALUES(?,?,?,?,?,?,?,1)");
 [
 ["Wireless Headphones","आरामदायक वायरलेस हेडफोन","Electronics",1299,1999,20,"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80"],
 ["Smart Watch","स्मार्ट फिटनेस वॉच","Electronics",1999,2999,15,"https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=80"],
 ["Classic T-Shirt","कॉटन टी-शर्ट","Fashion",499,799,30,"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=80"],
 ["Travel Backpack","ट्रैवल बैग","Fashion",999,1499,12,"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80"]
 ].forEach(p=>ins.run(...p));
}

app.use(session({
 secret:process.env.SESSION_SECRET||"replace-this-session-secret-before-production",
 resave:false, saveUninitialized:false,
 cookie:{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:7*86400000}
}));
app.use(express.static(path.join(__dirname,"public")));
const safeUser=u=>u?({id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role}):null;
function auth(req,res,next){if(!req.session.user)return res.status(401).json({error:"कृपया पहले लॉगिन करें"});next();}
function admin(req,res,next){if(!req.session.user||req.session.user.role!=="admin")return res.status(403).json({error:"Admin access required"});next();}

app.get("/api/store",(req,res)=>{
 const settings={}; for(const r of db.prepare("SELECT key,value FROM settings").all()) settings[r.key]=r.value;
 res.json({settings,user:safeUser(req.session.user),categories:db.prepare("SELECT * FROM categories WHERE active=1 ORDER BY name").all(),
 banners:db.prepare("SELECT * FROM banners WHERE active=1 ORDER BY sort_order,id DESC").all()});
});
app.get("/api/products",(req,res)=>{
 const q=String(req.query.q||"").trim(), cat=String(req.query.category||"").trim();
 let sql="SELECT * FROM products WHERE active=1", args=[];
 if(q){sql+=" AND (name LIKE ? OR description LIKE ? OR category LIKE ?)";args.push(`%${q}%`,`%${q}%`,`%${q}%`);}
 if(cat){sql+=" AND category=?";args.push(cat);}
 sql+=" ORDER BY featured DESC,id DESC";
 res.json(db.prepare(sql).all(...args));
});
app.post("/api/register",async(req,res)=>{
 const name=String(req.body.name||"").trim(),email=String(req.body.email||"").trim().toLowerCase(),phone=String(req.body.phone||"").trim(),password=String(req.body.password||"");
 if(name.length<2||!email.includes("@")||password.length<6)return res.status(400).json({error:"नाम, सही ईमेल और कम से कम 6 अक्षर का पासवर्ड भरें"});
 try{
  const r=db.prepare("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)").run(name,email,phone,bcrypt.hashSync(password,10));
  req.session.user=safeUser(db.prepare("SELECT * FROM users WHERE id=?").get(r.lastInsertRowid));
  res.json({user:req.session.user});
 }catch(e){res.status(400).json({error:"यह ईमेल पहले से रजिस्टर्ड है"});}
});
app.post("/api/login",(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase(),u=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if(!u||!bcrypt.compareSync(String(req.body.password||""),u.password_hash))return res.status(401).json({error:"ईमेल या पासवर्ड गलत है"});
 req.session.user=safeUser(u);res.json({user:req.session.user});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me",(req,res)=>res.json({user:safeUser(req.session.user)}));
app.put("/api/profile",auth,(req,res)=>{
 const name=String(req.body.name||"").trim(),phone=String(req.body.phone||"").trim();
 if(name.length<2)return res.status(400).json({error:"नाम सही भरें"});
 db.prepare("UPDATE users SET name=?,phone=? WHERE id=?").run(name,phone,req.session.user.id);
 req.session.user=safeUser(db.prepare("SELECT * FROM users WHERE id=?").get(req.session.user.id));
 res.json({user:req.session.user});
});
app.get("/api/addresses",auth,(req,res)=>res.json(db.prepare("SELECT * FROM addresses WHERE user_id=? ORDER BY is_default DESC,id DESC").all(req.session.user.id)));
app.post("/api/addresses",auth,(req,res)=>{
 const a=req.body;if(!a.full_name||!a.phone||!a.address||!a.city||!a.state||!a.pincode)return res.status(400).json({error:"सभी पता जानकारी भरें"});
 const r=db.prepare("INSERT INTO addresses(user_id,full_name,phone,address,city,state,pincode,is_default) VALUES(?,?,?,?,?,?,?,?)").run(req.session.user.id,a.full_name,a.phone,a.address,a.city,a.state,a.pincode,a.is_default?1:0);
 res.json({id:r.lastInsertRowid});
});
app.delete("/api/addresses/:id",auth,(req,res)=>{db.prepare("DELETE FROM addresses WHERE id=? AND user_id=?").run(req.params.id,req.session.user.id);res.json({ok:true});});
app.post("/api/orders",async(req,res)=>{
 const b=req.body, items=Array.isArray(b.items)?b.items:[];
 if(!items.length||!b.customer_name||!b.phone||!b.address||!b.city||!b.pincode)return res.status(400).json({error:"ऑर्डर और डिलीवरी की जानकारी पूरी भरें"});
 let subtotal=0,finalItems=[];
 const tx=db.transaction(()=>{
  for(const item of items){
   const p=db.prepare("SELECT * FROM products WHERE id=? AND active=1").get(Number(item.id));
   const qty=Math.max(1,Math.min(99,Number(item.quantity)||1));
   if(!p||p.stock<qty)throw new Error("कुछ प्रोडक्ट का स्टॉक उपलब्ध नहीं है");
   subtotal+=p.price*qty;finalItems.push({id:p.id,name:p.name,price:p.price,quantity:qty,image:p.image});
   db.prepare("UPDATE products SET stock=stock-? WHERE id=?").run(qty,p.id);
  }
  const shipping=subtotal>=Number(setting("free_shipping_min","499"))?0:Number(setting("shipping_charge","0"));
  const total=subtotal+shipping;
  const r=db.prepare(`INSERT INTO orders(user_id,customer_name,email,phone,address,city,state,pincode,items_json,subtotal,shipping,total,payment_method)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.session.user?.id||null,b.customer_name,b.email||"",b.phone,b.address,b.city,b.state||"",b.pincode,JSON.stringify(finalItems),subtotal,shipping,total,b.payment_method||"COD");
  return {id:r.lastInsertRowid,total,shipping};
 });
 try{const out=tx();res.json(out);}catch(e){res.status(400).json({error:e.message});}
});
app.get("/api/my-orders",auth,(req,res)=>res.json(db.prepare("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC").all(req.session.user.id)));
app.get("/api/admin/overview",admin,(req,res)=>res.json({
 products:db.prepare("SELECT COUNT(*) n FROM products").get().n,
 orders:db.prepare("SELECT COUNT(*) n FROM orders").get().n,
 customers:db.prepare("SELECT COUNT(*) n FROM users WHERE role='customer'").get().n,
 revenue:db.prepare("SELECT COALESCE(SUM(total),0) n FROM orders WHERE payment_status='Paid' OR payment_method='COD'").get().n
}));
app.get("/api/admin/products",admin,(req,res)=>res.json(db.prepare("SELECT * FROM products ORDER BY id DESC").all()));
app.post("/api/admin/products",admin,(req,res)=>{
 const p=req.body;if(!p.name||!Number.isFinite(Number(p.price))||Number(p.price)<0)return res.status(400).json({error:"नाम और सही कीमत जरूरी है"});
 const r=db.prepare("INSERT INTO products(name,description,category,price,mrp,stock,image,buy_url,featured,active) VALUES(?,?,?,?,?,?,?,?,?,?)")
 .run(p.name,p.description||"",p.category||"General",Number(p.price),Number(p.mrp)||Number(p.price),Math.max(0,Number(p.stock)||0),p.image||"",p.buy_url||"",p.featured?1:0,p.active===false?0:1);
 res.json({id:r.lastInsertRowid});
});
app.put("/api/admin/products/:id",admin,(req,res)=>{
 const p=req.body;db.prepare("UPDATE products SET name=?,description=?,category=?,price=?,mrp=?,stock=?,image=?,buy_url=?,featured=?,active=? WHERE id=?")
 .run(p.name,p.description||"",p.category||"General",Number(p.price),Number(p.mrp)||Number(p.price),Math.max(0,Number(p.stock)||0),p.image||"",p.buy_url||"",p.featured?1:0,p.active===false?0:1,req.params.id);
 res.json({ok:true});
});
app.delete("/api/admin/products/:id",admin,(req,res)=>{db.prepare("DELETE FROM products WHERE id=?").run(req.params.id);res.json({ok:true});});
app.get("/api/admin/categories",admin,(req,res)=>res.json(db.prepare("SELECT * FROM categories ORDER BY id DESC").all()));
app.post("/api/admin/categories",admin,(req,res)=>{const n=String(req.body.name||"").trim();if(!n)return res.status(400).json({error:"Category name required"});const cols=db.prepare("PRAGMA table_info(categories)").all();let r;if(cols.some(c=>c.name==="slug"))r=db.prepare("INSERT INTO categories(name,slug,image) VALUES(?,?,?)").run(n,n.toLowerCase().replace(/[^a-z]+/g,"-")+"-"+Date.now(),req.body.image||"");else r=db.prepare("INSERT INTO categories(name,image) VALUES(?,?)").run(n,req.body.image||"");res.json({id:r.lastInsertRowid});});
app.delete("/api/admin/categories/:id",admin,(req,res)=>{db.prepare("UPDATE categories SET active=0 WHERE id=?").run(req.params.id);res.json({ok:true});});
app.get("/api/admin/orders",admin,(req,res)=>res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC").all()));
app.put("/api/admin/orders/:id",admin,(req,res)=>{db.prepare("UPDATE orders SET order_status=?,payment_status=? WHERE id=?").run(req.body.order_status||"Placed",req.body.payment_status||"Pending",req.params.id);res.json({ok:true});});
app.get("/api/admin/customers",admin,(req,res)=>res.json(db.prepare("SELECT id,name,email,phone,created_at FROM users WHERE role='customer' ORDER BY id DESC").all()));
app.get("/api/admin/settings",admin,(req,res)=>{const out={};for(const r of db.prepare("SELECT key,value FROM settings").all())out[r.key]=r.value;res.json(out);});
app.put("/api/admin/settings",admin,(req,res)=>{for(const [k,v] of Object.entries(req.body||{}))if(typeof v==="string"||typeof v==="number")setSetting(k,v);res.json({ok:true});});
app.get("/api/admin/banners",admin,(req,res)=>res.json(db.prepare("SELECT * FROM banners ORDER BY sort_order,id DESC").all()));
app.post("/api/admin/banners",admin,(req,res)=>{const b=req.body;const r=db.prepare("INSERT INTO banners(title,subtitle,image,link,active,sort_order) VALUES(?,?,?,?,?,?)").run(b.title||"",b.subtitle||"",b.image||"",b.link||"",b.active===false?0:1,Number(b.sort_order)||0);res.json({id:r.lastInsertRowid});});
app.put("/api/admin/banners/:id",admin,(req,res)=>{const b=req.body;db.prepare("UPDATE banners SET title=?,subtitle=?,image=?,link=?,active=?,sort_order=? WHERE id=?").run(b.title||"",b.subtitle||"",b.image||"",b.link||"",b.active===false?0:1,Number(b.sort_order)||0,req.params.id);res.json({ok:true});});
app.delete("/api/admin/banners/:id",admin,(req,res)=>{db.prepare("DELETE FROM banners WHERE id=?").run(req.params.id);res.json({ok:true});});

app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
const PORT=Number(process.env.PORT||3000);
app.listen(PORT,"0.0.0.0",()=>console.log("India Shopping running on "+PORT));
