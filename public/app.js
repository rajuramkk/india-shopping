const $=s=>document.querySelector(s);
let products=[],categories=[],cart=JSON.parse(localStorage.getItem("is_cart")||"[]"),config={},lang="en";
const icons=["💻","👕","🛋️","💄","👟","🧸","📚","🛒"];
function toast(s){const t=$("#toast");t.textContent=s;t.style.display="block";setTimeout(()=>t.style.display="none",2400)}
async function api(url,opts={}){const r=await fetch(url,{headers:{"Content-Type":"application/json"},...opts});const d=await r.json();if(!r.ok)throw Error(d.error||"Something went wrong");return d}
function money(n){return "₹"+Number(n).toLocaleString("en-IN")}
function saveCart(){localStorage.setItem("is_cart",JSON.stringify(cart));$("#cartCount").textContent=cart.reduce((s,i)=>s+i.quantity,0)}
function renderProducts(list){$("#products").innerHTML=list.length?list.map(p=>`<article class="product"><img src="${esc(p.image||"https://placehold.co/400x300?text=Product")}" onerror="this.src='https://placehold.co/400x300?text=Product'"><div class="product-body"><h3>${esc(p.name)}</h3><div class="muted">${esc(p.category||"")}</div><div class="price">${money(p.price)} <span class="old">${money(p.mrp||p.price)}</span></div><button onclick="addCart(${p.id})" ${p.stock<1?"disabled":""}>${p.stock<1?"Out of stock":"Add to Cart"}</button></div></article>`).join(""):"<p>No products found.</p>"}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function init(){config=await api("/api/config");categories=await api("/api/categories");products=await api("/api/products");renderCategories();renderProducts(products);saveCart();$("#accountBtn").onclick=accountModal;$("#cartBtn").onclick=cartModal;$("#closeModal").onclick=()=>$("#modal").classList.add("hidden");$("#searchForm").onsubmit=async e=>{e.preventDefault();const q=$("#search").value;renderProducts(await api("/api/products?q="+encodeURIComponent(q)))};$("#allProducts").onclick=()=>renderProducts(products);$("#newsletter").onsubmit=e=>{e.preventDefault();toast("Thank you for subscribing!");e.target.reset()};$("#language").onchange=e=>setLanguage(e.target.value)}
function renderCategories(){const nav=$("#categories"),tiles=$("#categoryTiles");nav.innerHTML=`<button class="active" data-slug="">☰ All Categories</button>`+categories.map(c=>`<button data-slug="${c.slug}">${esc(c.name)}</button>`).join("");tiles.innerHTML=categories.map((c,i)=>`<div class="tile" data-slug="${c.slug}"><span>${icons[i%icons.length]}</span>${esc(c.name)}</div>`).join("");[...nav.querySelectorAll("button"),...tiles.querySelectorAll(".tile")].forEach(b=>b.onclick=async()=>{const slug=b.dataset.slug;renderProducts(slug?await api("/api/products?category="+slug):products);document.querySelectorAll("#categories button").forEach(x=>x.classList.toggle("active",x.dataset.slug===slug))})}
function show(html){$("#modalContent").innerHTML=html;$("#modal").classList.remove("hidden")}
function accountModal(){show(`<h2>My Account / मेरा खाता</h2><div class="tabs"><button onclick="loginForm()">Login</button> <button onclick="registerForm()">Create account</button> ${config.user?.role==="admin"?'<button onclick="adminPanel()">Admin Panel</button>':""} ${config.user?'<button onclick="myOrders()">My Orders</button><button onclick="logout()">Logout</button>':""}</div><div id="accountContent">${config.user?`<p>Welcome, ${esc(config.user.name)}</p>`:"<p>Please login or create an account.</p>"}</div>`)}
function loginForm(){$("#accountContent").innerHTML=`<h3>Login</h3><label>Email</label><input id="em" type="email"><label>Password</label><input id="pw" type="password"><button class="primary" onclick="login()">Login</button>`}
function registerForm(){$("#accountContent").innerHTML=`<h3>Create account</h3><label>Name</label><input id="rn"><label>Email</label><input id="re" type="email"><label>Phone</label><input id="rp"><label>Password (8+ characters)</label><input id="rpass" type="password"><button class="primary" onclick="register()">Register</button>`}
async function login(){
  try{
    const d=await api("/api/login",{
      method:"POST",
      body:JSON.stringify({
        email:$("#em").value,
        password:$("#pw").value
      })
    });
    config={...config,user:d.user};
    toast("Logged in");
    accountModal();
  }catch(e){
    toast(e.message);
  }
}
async function register(){
  try{
    const d=await api("/api/register",{
      method:"POST",
      body:JSON.stringify({
        name:$("#rn").value,
        email:$("#re").value,
        phone:$("#rp").value,
        password:$("#rpass").value
      })
    });
    config={...config,user:d.user};
    toast("Account created");
    accountModal();
  }catch(e){
    toast(e.message);
  }
}
async function logout(){await api("/api/logout",{method:"POST"});config.user=null;accountModal();toast("Logged out")}
function addCart(id){const p=products.find(x=>x.id===id);if(!p)return;const old=cart.find(x=>x.id===id);if(old)old.quantity++;else cart.push({id,quantity:1});saveCart();toast("Added to cart")}
function cartModal(){const lines=cart.map(i=>{const p=products.find(x=>x.id===i.id);return p?{...p,quantity:i.quantity}:null}).filter(Boolean);const total=lines.reduce((s,p)=>s+p.price*p.quantity,0);show(`<h2>Shopping Cart / खरीदारी कार्ट</h2>${lines.length?lines.map(p=>`<div class="cart-line"><div><b>${esc(p.name)}</b><br>${money(p.price)} × <button onclick="changeQty(${p.id},-1)">−</button> ${p.quantity} <button onclick="changeQty(${p.id},1)">+</button></div><b>${money(p.price*p.quantity)}</b></div>`).join(""):`<p>Your cart is empty.</p>`}<h3>Subtotal: ${money(total)}</h3><p class="muted">Shipping ₹49 below ₹499. Free shipping above ₹499.</p>${lines.length?'<button class="primary" onclick="checkoutForm()">Proceed to Checkout</button>':""}`)}
function changeQty(id,d){const i=cart.find(x=>x.id===id);if(i){i.quantity+=d;if(i.quantity<1)cart=cart.filter(x=>x.id!==id)}saveCart();cartModal()}
function checkoutForm(){if(!cart.length)return;show(`<h2>Delivery Details / डिलीवरी विवरण</h2><form id="checkout"><label>Full name</label><input name="name" required value="${esc(config.user?.name||"")}"><label>Email</label><input name="email" type="email" required value="${esc(config.user?.email||"")}"><label>Phone</label><input name="phone" required value="${esc(config.user?.phone||"")}"><label>Address</label><textarea name="address" required></textarea><label>City</label><input name="city" required><label>State</label><input name="state" required><label>PIN code</label><input name="pincode" required><label>Payment Method</label><select name="method"><option value="COD">Cash on Delivery</option><option value="Online">UPI / Debit-Credit Card / Net Banking (Razorpay)</option></select><p class="muted">Online payment is enabled after Razorpay keys are configured by the store owner.</p><button class="primary">Place Order</button></form>`);$("#checkout").onsubmit=placeOrder}
async function placeOrder(e){e.preventDefault();const fd=new FormData(e.target),customer=Object.fromEntries(fd.entries()),items=cart.map(x=>({id:x.id,quantity:x.quantity}));try{if(customer.method==="COD"){const d=await api("/api/orders",{method:"POST",body:JSON.stringify({customer,items})});cart=[];saveCart();show(`<h2>Order placed successfully!</h2><p>Your order number is <b>#${d.orderId}</b></p><p>Total: ${money(d.total)}</p><button class="primary" onclick="closeAndShop()">Continue Shopping</button>`)}else await onlinePay(customer,items)}catch(err){toast(err.message)}}
function closeAndShop(){$("#modal").classList.add("hidden");}
async function onlinePay(customer,items){if(!config.razorpayEnabled)throw Error("Online payments are not configured by the store owner yet.");const order=await api("/api/payments/create-order",{method:"POST",body:JSON.stringify({items})});const script=document.createElement("script");script.src="https://checkout.razorpay.com/v1/checkout.js";script.onload=()=>{const r=new Razorpay({key:order.key,amount:order.amount,currency:order.currency,name:"India Shopping",description:"Shopping order",order_id:order.id,handler:async response=>{try{const d=await api("/api/payments/verify",{method:"POST",body:JSON.stringify({...response,items,customer})});cart=[];saveCart();show(`<h2>Payment successful!</h2><p>Order #${d.orderId} confirmed.</p><button class="primary" onclick="closeAndShop()">Continue Shopping</button>`)}catch(e){toast(e.message)}},theme:{color:"#1769d2"}});r.open()};document.body.appendChild(script)}
async function myOrders(){try{const orders=await api("/api/orders");$("#accountContent").innerHTML="<h3>My Orders</h3>"+(orders.length?orders.map(o=>`<div class='cart-line'><div><b>Order #${o.id}</b><br>${new Date(o.created_at).toLocaleString()}<br>${esc(o.order_status)} · ${esc(o.payment_status)}</div><b>${money(o.total)}</b></div>`).join(""):"<p>No orders yet.</p>")}catch(e){toast(e.message)}}
async function adminPanel(){try{const stats=await api("/api/admin/stats");show(`<h2>Admin Dashboard</h2><div class="stat-grid"><div class="stat">Sales<br><b>${money(stats.sales)}</b></div><div class="stat">Orders<br><b>${stats.orders}</b></div><div class="stat">Customers<br><b>${stats.customers}</b></div><div class="stat">Products<br><b>${stats.products}</b></div></div><div class="admin-layout"><div class="admin-tabs"><button onclick="adminProducts()">Products</button><button onclick="adminOrders()">Orders</button><button onclick="adminCategories()">Categories</button></div><div id="adminContent"><p>Select a section.</p></div></div>`)}catch(e){toast(e.message)}}
async function adminProducts(){const [ps,cs]=await Promise.all([api("/api/admin/products"),api("/api/admin/categories")]);$("#adminContent").innerHTML=`<h3>Products</h3><button class="btn" onclick="productForm()">Add Product</button><table class="table"><tr><th>Name</th><th>Price</th><th>Stock</th><th></th></tr>${ps.map(p=>`<tr><td>${esc(p.name)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><button onclick="editProduct(${p.id})">Edit</button> <button onclick="deleteProduct(${p.id})">Delete</button></td></tr>`).join("")}</table><div id="productEditor"></div>`;window.adminProductCache=ps;window.adminCategoryCache=cs}
function productForm(p={}){$("#productEditor").innerHTML=`<h3>${p.id?"Edit":"Add"} Product</h3><label>Name</label><input id="pn" value="${esc(p.name||"")}"><label>Description</label><textarea id="pd">${esc(p.description||"")}</textarea><label>Category</label><select id="pc">${window.adminCategoryCache.map(c=>`<option value="${c.id}" ${p.category_id===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select><label>Price</label><input id="pp" type="number" min="0" value="${p.price||0}"><label>MRP</label><input id="pm" type="number" min="0" value="${p.mrp||0}"><label>Stock</label><input id="ps" type="number" min="0" value="${p.stock||0}"><label>Image URL</label><input id="pi" value="${esc(p.image||"")}"><label><input id="pf" type="checkbox" ${p.featured?"checked":""} style="width:auto"> Featured</label><button class="primary" onclick="saveProduct(${p.id||0})">Save Product</button>`}
function editProduct(id){productForm(window.adminProductCache.find(p=>p.id===id))}
async function saveProduct(id){const p={name:$("#pn").value,description:$("#pd").value,category_id:Number($("#pc").value),price:Number($("#pp").value),mrp:Number($("#pm").value),stock:Number($("#ps").value),image:$("#pi").value,featured:$("#pf").checked};try{await api(id?"/api/admin/products/"+id:"/api/admin/products",{method:id?"PUT":"POST",body:JSON.stringify(p)});toast("Product saved");adminProducts()}catch(e){toast(e.message)}}
async function deleteProduct(id){if(!confirm("Delete this product?"))return;await api("/api/admin/products/"+id,{method:"DELETE"});adminProducts()}
async function adminOrders(){const os=await api("/api/admin/orders");$("#adminContent").innerHTML=`<h3>Orders</h3><table class="table"><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Update</th></tr>${os.map(o=>`<tr><td>#${o.id}</td><td>${esc(o.customer_name)}</td><td>${money(o.total)}</td><td>${esc(o.order_status)}</td><td><select onchange="updateOrder(${o.id},this.value)">${["Placed","Confirmed","Packed","Shipped","Delivered","Cancelled"].map(s=>`<option ${o.order_status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</table>`}
async function updateOrder(id,status){await api("/api/admin/orders/"+id,{method:"PATCH",body:JSON.stringify({status})});toast("Order updated")}
async function adminCategories(){const cs=await api("/api/admin/categories");$("#adminContent").innerHTML=`<h3>Categories</h3><ul>${cs.map(c=>`<li>${esc(c.name)}</li>`).join("")}</ul><input id="newCategory" placeholder="New category name"><button onclick="addCategory()">Add Category</button>`}
async function addCategory(){await api("/api/admin/categories",{method:"POST",body:JSON.stringify({name:$("#newCategory").value})});adminCategories();toast("Category added")}
function setLanguage(v){lang=v;document.querySelectorAll("[data-en]").forEach(el=>el.textContent=el.dataset[v]);}
init().catch(e=>toast(e.message));
