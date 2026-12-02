const $=s=>document.querySelector(s);
let products=[],categories=[],cart=[],config={},lang="en",activeList=[];
try{cart=JSON.parse(localStorage.getItem("is_cart")||"[]");if(!Array.isArray(cart))cart=[]}catch{cart=[]}
const categoryIcons=["📱","👗","🏠","💄","⚽","🧸","📚","🛒","🎧","⌚"];
function toast(s){const t=$("#toast");t.textContent=s;t.style.display="block";clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>t.style.display="none",2600)}
async function api(url,opts={}){const r=await fetch(url,{credentials:"same-origin",headers:{"Content-Type":"application/json",...(opts.headers||{})},...opts});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||"Request failed. Please try again.");return d}
function money(n){return "₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0})}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function saveCart(){localStorage.setItem("is_cart",JSON.stringify(cart));$("#cartCount").textContent=cart.reduce((s,i)=>s+Number(i.quantity||0),0)}
function safeImage(url){return url||"https://placehold.co/600x500/f1f3f6/667085?text=India+Shopping"}
function renderProducts(list){activeList=list.slice();$("#resultCount").textContent=`${list.length} product${list.length===1?"":"s"} found`;$("#products").innerHTML=list.length?list.map(p=>{const discount=p.mrp>p.price?Math.round((p.mrp-p.price)*100/p.mrp):0;return `<article class="product-card"><div class="product-image-wrap"><img loading="lazy" src="${esc(safeImage(p.image))}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='https://placehold.co/600x500/f1f3f6/667085?text=Image+Unavailable'">${discount?`<span class="product-tag">${discount}% OFF</span>`:""}</div><div class="product-info"><div class="product-category">${esc(p.category||"India Shopping")}</div><h3>${esc(p.name)}</h3><div class="product-desc">${esc(p.description||"Quality product at a great price.")}</div><div class="product-price">${money(p.price)} ${p.mrp>p.price?`<del>${money(p.mrp)}</del><span class="discount">${discount}% off</span>`:""}</div><div class="product-actions"><button class="add-button" onclick="addCart(${Number(p.id)})" ${p.stock<1?"disabled":""}>${p.stock<1?"Out of stock":"Add to cart"}</button><button class="buy-button" onclick="buyNow(${Number(p.id)})" ${p.stock<1?"disabled":""}>Buy now</button></div></div></article>`}).join(""):`<div class="empty-state"><strong>No products found</strong>Try another search or category.</div>`}
function renderCategories(){const nav=$("#categories"),tiles=$("#categoryTiles");nav.innerHTML=`<button class="active" data-slug="">All products</button>`+categories.map(c=>`<button data-slug="${esc(c.slug)}">${esc(c.name)}</button>`).join("");tiles.innerHTML=categories.map((c,i)=>`<button class="category-tile" data-slug="${esc(c.slug)}"><span class="category-icon">${categoryIcons[i%categoryIcons.length]}</span><b>${esc(c.name)}</b></button>`).join("");[...nav.querySelectorAll("button"),...tiles.querySelectorAll("button")].forEach(b=>b.onclick=()=>filterCategory(b.dataset.slug))}
async function filterCategory(slug){try{const list=slug?await api("/api/products?category="+encodeURIComponent(slug)):products;renderProducts(list);document.querySelectorAll("#categories button").forEach(x=>x.classList.toggle("active",x.dataset.slug===slug));$("#featured").scrollIntoView({behavior:"smooth",block:"start"})}catch(e){toast(e.message)}}
function show(html){$("#modalContent").innerHTML=html;$("#modal").classList.remove("hidden")}
function closeModal(){$("#modal").classList.add("hidden")}
function accountModal(){show(`<h2>My account / मेरा खाता</h2>${config.user?`<div class="account-welcome"><b>Welcome, ${esc(config.user.name)}</b><small>${esc(config.user.email)} · ${esc(config.user.phone||"Phone not added")}</small></div>`:"<p class='muted'>Sign in to view your account and orders.</p>"}<div class="tabs">${config.user?`<button onclick="profileView()">My profile</button><button onclick="myOrders()">My orders</button>${config.user.role==="admin"?'<button onclick="adminPanel()">Admin panel</button>':""}<button onclick="logout()">Logout</button>`:`<button onclick="loginForm()">Login</button><button onclick="registerForm()">Create account</button>`}</div><div id="accountContent"></div>`);if(config.user)profileView();else loginForm()}
function loginForm(){$("#accountContent").innerHTML=`<h3>Login to your account</h3><label>Email address</label><input id="em" type="email" autocomplete="email" required><label>Password</label><input id="pw" type="password" autocomplete="current-password" required><button class="primary" onclick="login()">Login</button><p class="muted">New here? <a href="#" onclick="registerForm();return false">Create an account</a></p>`}
function registerForm(){$("#accountContent").innerHTML=`<h3>Create your account</h3><label>Full name</label><input id="rn" autocomplete="name" required><label>Email address</label><input id="re" type="email" autocomplete="email" required><label>Mobile number</label><input id="rp" type="tel" autocomplete="tel"><label>Password (minimum 8 characters)</label><input id="rpass" type="password" autocomplete="new-password" required><button class="primary" onclick="register()">Create account</button>`}
async function login(){try{const d=await api("/api/login",{method:"POST",body:JSON.stringify({email:$("#em").value.trim(),password:$("#pw").value})});config.user=d.user;toast("Login successful");accountModal()}catch(e){toast(e.message)}}
async function register(){try{const d=await api("/api/register",{method:"POST",body:JSON.stringify({name:$("#rn").value.trim(),email:$("#re").value.trim(),phone:$("#rp").value.trim(),password:$("#rpass").value})});config.user=d.user;toast("Account created successfully");accountModal()}catch(e){toast(e.message)}}
async function logout(){try{await api("/api/logout",{method:"POST"});config.user=null;toast("Logged out");accountModal()}catch(e){toast(e.message)}}
function profileView() {
  const u = config.user || {};

  $("#accountContent").innerHTML = `
    <h3>My Profile / मेरी जानकारी</h3>

    <label>Full Name / पूरा नाम</label>
    <input id="profileName" value="${esc(u.name || "")}">

    <label>Email / ईमेल</label>
    <input value="${esc(u.email || "")}" disabled>

    <label>Mobile Number / मोबाइल नंबर</label>
    <input id="profilePhone" type="tel"
      value="${esc(u.phone || "")}"
      placeholder="Enter mobile number">

    <label>Account Type</label>
    <input value="${esc(u.role === "admin" ? "Administrator" : "Customer")}" disabled>

    <button class="primary" onclick="saveProfile()">
      Save Profile / जानकारी सेव करें
    </button>
  `;
}

async function saveProfile() {
  const name = $("#profileName").value.trim();
  const phone = $("#profilePhone").value.trim();

  try {
    const d = await api("/api/profile", {
      method: "PUT",
      body: JSON.stringify({ name, phone })
    });

    config.user = d.user;
    toast("Profile updated successfully");
    accountModal();
  } catch (e) {
    toast(e.message);
  }
}
function addCart(id){const p=products.find(x=>Number(x.id)===Number(id));if(!p||p.stock<1)return toast("Product is unavailable");const old=cart.find(x=>Number(x.id)===Number(id));if(old)old.quantity=Math.min(99,old.quantity+1);else cart.push({id:Number(id),quantity:1});saveCart();toast("Added to cart")}
function buyNow(id){addCart(id);cartModal()}
function cartLines(){return cart.map(i=>{const p=products.find(x=>Number(x.id)===Number(i.id));return p?{...p,quantity:Number(i.quantity)}:null}).filter(Boolean)}
function cartModal(){const lines=cartLines(),subtotal=lines.reduce((s,p)=>s+p.price*p.quantity,0),shipping=subtotal>=499?0:49;show(`<h2>Your shopping cart</h2>${lines.length?lines.map(p=>`<div class="cart-line"><div><b>${esc(p.name)}</b><br><span class="muted">${money(p.price)} each</span><br><button onclick="changeQty(${p.id},-1)">−</button> ${p.quantity} <button onclick="changeQty(${p.id},1)">+</button> <button onclick="removeCart(${p.id})">Remove</button></div><b>${money(p.price*p.quantity)}</b></div>`).join(""):`<div class="empty-state"><strong>Your cart is empty</strong>Add products to get started.</div>`}<div class="cart-line"><span>Subtotal</span><b>${money(subtotal)}</b></div><div class="cart-line"><span>Delivery</span><b>${shipping?money(shipping):"FREE"}</b></div><h3>Total: ${money(subtotal+shipping)}</h3>${lines.length?`<button class="primary" onclick="checkoutForm()">Continue to checkout</button>`:""}`)}
function changeQty(id,d){const i=cart.find(x=>Number(x.id)===Number(id));if(!i)return;i.quantity+=d;if(i.quantity<=0)cart=cart.filter(x=>Number(x.id)!==Number(id));saveCart();cartModal()}
function removeCart(id){cart=cart.filter(x=>Number(x.id)!==Number(id));saveCart();cartModal()}
function checkoutForm(){if(!cart.length)return;const u=config.user||{};show(`<h2>Delivery details</h2><form id="checkout"><div class="form-grid"><div><label>Full name</label><input name="name" required value="${esc(u.name||"")}"></div><div><label>Email</label><input name="email" type="email" required value="${esc(u.email||"")}"></div><div><label>Phone</label><input name="phone" required value="${esc(u.phone||"")}"></div><div><label>PIN code</label><input name="pincode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></div></div><label>Full address</label><textarea name="address" required></textarea><div class="form-grid"><div><label>City</label><input name="city" required></div><div><label>State</label><input name="state" required></div></div><label>Payment method</label><select name="method"><option value="COD">Cash on Delivery</option><option value="Online" ${config.razorpayEnabled?"":"disabled"}>UPI / Debit-Credit Card / Net Banking (Razorpay)</option></select>${config.razorpayEnabled?"<p class='muted'>Online payment is available through the store's configured Razorpay account.</p>":"<p class='muted'>Online payment is not enabled yet. Cash on Delivery is available.</p>"}<button class="primary">Place order</button></form>`);$("#checkout").onsubmit=placeOrder}
async function placeOrder(e){e.preventDefault();const customer=Object.fromEntries(new FormData(e.target).entries()),items=cart.map(x=>({id:x.id,quantity:x.quantity}));try{if(customer.method==="COD"){const d=await api("/api/orders",{method:"POST",body:JSON.stringify({customer,items})});cart=[];saveCart();show(`<div class="empty-state"><strong>🎉 Order placed successfully!</strong>Your order number is <b>#${d.orderId}</b><p>Total: ${money(d.total)}</p><button class="primary" onclick="closeAndShop()">Continue shopping</button></div>`)}else await onlinePay(customer,items)}catch(err){toast(err.message)}}
function closeAndShop(){closeModal();window.scrollTo({top:0,behavior:"smooth"})}
async function onlinePay(customer,items){if(!config.razorpayEnabled)throw Error("Online payment is not configured.");const order=await api("/api/payments/create-order",{method:"POST",body:JSON.stringify({items})});if(!window.Razorpay){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://checkout.razorpay.com/v1/checkout.js";s.onload=resolve;s.onerror=()=>reject(Error("Payment window could not load. Check your internet."));document.body.appendChild(s)})}const r=new Razorpay({key:order.key,amount:order.amount,currency:order.currency,name:"India Shopping",description:"Shopping order",order_id:order.id,handler:async response=>{try{const d=await api("/api/payments/verify",{method:"POST",body:JSON.stringify({...response,items,customer})});cart=[];saveCart();show(`<div class="empty-state"><strong>Payment successful!</strong>Order #${d.orderId} confirmed.<button class="primary" onclick="closeAndShop()">Continue shopping</button></div>`)}catch(e){toast(e.message)}},theme:{color:"#f36b32"}});r.open()}
async function myOrders(){try{const orders=await api("/api/orders");$("#accountContent").innerHTML=`<h3>My orders</h3>${orders.length?orders.map(o=>`<div class="cart-line"><div><b>Order #${o.id}</b><br><span class="muted">${new Date(o.created_at+"Z").toLocaleString()}</span><br>${esc(o.order_status)} · ${esc(o.payment_status)}</div><b>${money(o.total)}</b></div>`).join(""):`<div class="empty-state"><strong>No orders yet</strong>Your placed orders will appear here.</div>`}`}catch(e){toast(e.message)}}
async function adminPanel(){try{const s=await api("/api/admin/stats");show(`<h2>Store dashboard</h2><div class="stat-grid"><div class="stat">Total sales<b>${money(s.sales)}</b></div><div class="stat">Orders<b>${s.orders}</b></div><div class="stat">Customers<b>${s.customers}</b></div><div class="stat">Products<b>${s.products}</b></div></div><div class="admin-layout"><div class="admin-tabs"><button onclick="adminProducts()">Products</button><button onclick="adminOrders()">Orders</button><button onclick="adminCategories()">Categories</button><button onclick="adminSettingsInfo()">Store settings</button></div><div id="adminContent"><p class="muted">Choose a management section.</p></div></div>`)}catch(e){toast(e.message)}}
async function adminProducts(){try{const [ps,cs]=await Promise.all([api("/api/admin/products"),api("/api/admin/categories")]);window.adminProductCache=ps;window.adminCategoryCache=cs;$("#adminContent").innerHTML=`<h3>Manage products</h3><button class="primary" onclick="productForm()">+ Add product</button><div class="table-wrap"><table class="table"><tr><th>Product</th><th>Price</th><th>Stock</th><th>Action</th></tr>${ps.map(p=>`<tr><td>${esc(p.name)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><button onclick="editProduct(${p.id})">Edit</button> <button onclick="deleteProduct(${p.id})">Delete</button></td></tr>`).join("")}</table></div><div id="productEditor"></div>`}catch(e){toast(e.message)}}
function productForm(p={}) {
  $("#productEditor").innerHTML = `
    <h3>${p.id ? "Edit" : "Add"} Product</h3>

    <label>Product Name</label>
    <input id="pn" value="${esc(p.name || "")}">

    <label>Description</label>
    <textarea id="pd">${esc(p.description || "")}</textarea>

    <label>Category</label>
    <select id="pc">
      ${(window.adminCategoryCache || []).map(c => `
        <option value="${c.id}" ${Number(p.category_id) === Number(c.id) ? "selected" : ""}>
          ${esc(c.name)}
        </option>
      `).join("")}
    </select>

    <label>Selling Price</label>
    <input id="pp" type="number" min="0" value="${p.price || 0}">

    <label>MRP</label>
    <input id="pm" type="number" min="0" value="${p.mrp || 0}">

    <label>Stock</label>
    <input id="ps" type="number" min="0" value="${p.stock || 0}">

    <label>Product Image URL</label>
    <input id="pi" value="${esc(p.image || "")}">

    <label>Amazon / Flipkart Buy Link</label>
    <input id="pb" type="url" value="${esc(p.buy_url || "")}"
      placeholder="https://www.amazon.in/...">

    <label>
      <input id="pf" type="checkbox" ${p.featured ? "checked" : ""}>
      Featured Product
    </label>

    <button class="primary" onclick="saveProduct(${p.id || 0})">
      Save Product
    </button>
  `;
}
async function deleteProduct(id){if(!confirm("Delete this product?"))return;try{await api("/api/admin/products/"+id,{method:"DELETE"});toast("Product removed");adminProducts()}catch(e){toast(e.message)}}
async function adminOrders(){try{const os=await api("/api/admin/orders");$("#adminContent").innerHTML=`<h3>Manage orders</h3><div class="table-wrap"><table class="table"><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Update</th></tr>${os.map(o=>`<tr><td>#${o.id}</td><td>${esc(o.customer_name)}<br>${esc(o.phone)}</td><td>${money(o.total)}</td><td>${esc(o.order_status)}</td><td><select onchange="updateOrder(${o.id},this.value)">${["Placed","Confirmed","Packed","Shipped","Delivered","Cancelled"].map(s=>`<option ${o.order_status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</table></div>`}catch(e){toast(e.message)}}
async function updateOrder(id,status){try{await api("/api/admin/orders/"+id,{method:"PATCH",body:JSON.stringify({status})});toast("Order status updated")}catch(e){toast(e.message)}}
async function adminCategories(){try{const cs=await api("/api/admin/categories");$("#adminContent").innerHTML=`<h3>Manage categories</h3><ul>${cs.map(c=>`<li>${esc(c.name)}</li>`).join("")}</ul><label>New category name</label><input id="newCategory" placeholder="e.g. Kitchen appliances"><button class="primary" onclick="addCategory()">Add category</button>`}catch(e){toast(e.message)}}
async function addCategory(){try{await api("/api/admin/categories",{method:"POST",body:JSON.stringify({name:$("#newCategory").value.trim()})});toast("Category added");categories=await api("/api/categories");renderCategories();adminCategories()}catch(e){toast(e.message)}}
function adminSettingsInfo(){$("#adminContent").innerHTML=`<h3>Store settings</h3><p class="muted">Your current server supports product, category and order management. Store-wide settings such as logo, banners, business contact, shipping rules and profile editing need additional database/API work. This panel does not pretend to save settings that the server cannot yet store.</p><div class="account-welcome"><b>Current store</b><small>India Shopping · INR · COD enabled${config.razorpayEnabled?" · Razorpay configured":" · Razorpay not configured"}</small></div>`}
function setLanguage(v){lang=v;document.documentElement.lang=v;document.querySelectorAll("[data-en]").forEach(el=>{const val=el.dataset[v];if(val)el.textContent=val})}
async function init(){try{config=await api("/api/config");const me=await api("/api/me");config.user=me.user;[categories,products]=await Promise.all([api("/api/categories"),api("/api/products")]);renderCategories();renderProducts(products);saveCart();$("#accountBtn").onclick=accountModal;$("#cartBtn").onclick=cartModal;$("#closeModal").onclick=closeModal;$("#modal").addEventListener("click",e=>{if(e.target===$("#modal"))closeModal()});$("#searchForm").onsubmit=async e=>{e.preventDefault();try{renderProducts(await api("/api/products?q="+encodeURIComponent($("#search").value.trim())));$("#featured").scrollIntoView({behavior:"smooth"})}catch(err){toast(err.message)}};$("#allProducts").onclick=()=>{renderProducts(products);document.querySelectorAll("#categories button").forEach(x=>x.classList.toggle("active",!x.dataset.slug))};$("#sortProducts").onchange=e=>{const a=activeList.slice();if(e.target.value==="price-low")a.sort((x,y)=>x.price-y.price);if(e.target.value==="price-high")a.sort((x,y)=>y.price-x.price);if(e.target.value==="name")a.sort((x,y)=>x.name.localeCompare(y.name));renderProducts(a)};$("#newsletter").onsubmit=e=>{e.preventDefault();toast("Thank you for subscribing!");e.target.reset()};$("#language").onchange=e=>setLanguage(e.target.value);$("#year").textContent=new Date().getFullYear()}catch(e){toast("Store could not load: "+e.message);$("#products").innerHTML=`<div class="empty-state"><strong>Store is temporarily unavailable</strong>${esc(e.message)}</div>`}}
init();
