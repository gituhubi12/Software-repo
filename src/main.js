
import "./style.css";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const STORE_KEY = "restaurantos-demo-v1";

const money = n => new Intl.NumberFormat("en-NP", {
  style: "currency",
  currency: "NPR",
  maximumFractionDigits: 0
}).format(Number(n || 0));

const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const defaultMenu = [
  {id:"b1",name:"Chicken Dum Biryani",category:"Biryani",price:350,emoji:"🍛",available:true,desc:"Fragrant basmati rice with chicken"},
  {id:"b2",name:"Mutton Biryani",category:"Biryani",price:480,emoji:"🍛",available:true,desc:"Slow-cooked mutton biryani"},
  {id:"b3",name:"Veg Biryani",category:"Biryani",price:260,emoji:"🥘",available:true,desc:"Aromatic vegetable biryani"},
  {id:"b4",name:"Chicken Biryani Half",category:"Biryani",price:220,emoji:"🍛",available:true,desc:"Half portion chicken biryani"},
  {id:"b5",name:"Family Biryani Combo",category:"Combos",price:1100,emoji:"🍱",available:true,desc:"Family sharing biryani combo"},
  {id:"b6",name:"Chicken 65",category:"Starters",price:280,emoji:"🍗",available:true,desc:"Spicy crispy chicken"},
  {id:"b7",name:"Chicken Tikka",category:"Starters",price:320,emoji:"🍢",available:true,desc:"Grilled chicken tikka"},
  {id:"b8",name:"Paneer Tikka",category:"Starters",price:260,emoji:"🧀",available:true,desc:"Grilled paneer"},
  {id:"b9",name:"Raita",category:"Sides",price:70,emoji:"🥣",available:true,desc:"Fresh yogurt side"},
  {id:"b10",name:"Gulab Jamun",category:"Desserts",price:120,emoji:"🍮",available:true,desc:"Traditional sweet"},
  {id:"b11",name:"Mango Lassi",category:"Drinks",price:150,emoji:"🥤",available:true,desc:"Chilled mango yogurt drink"},
  {id:"b12",name:"Mineral Water",category:"Drinks",price:40,emoji:"💧",available:true,desc:"Bottled drinking water"}
];

const defaultTables = Array.from({length:12},(_,i)=>({
  id:i+1,
  name:`T${String(i+1).padStart(2,"0")}`,
  seats:i<4?2:i<9?4:6,
  status:"Available"
}));

function loadState(){
  try {
    const old = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    const oldMenu = old.menu || [];
    const isOldSample = oldMenu.some(x =>
      ["Chicken Momo","Veg Momo","Classic Burger"].includes(x.name)
    );

    return {
      menu: !oldMenu.length || isOldSample ? defaultMenu : oldMenu,
      tables: old.tables || defaultTables,
      orders: old.orders || [],
      customers: old.customers || []
    };
  } catch {
    return {
      menu: defaultMenu,
      tables: defaultTables,
      orders: [],
      customers: []
    };
  }
}

let state = loadState();
let restaurantId = null;
let inventoryItems = [];
let inventoryMovements = [];
let currentPage = "Overview";
let cart = [];
let orderType = "Dine in";
let selectedTable = "";
let categoryFilter = "All";
let searchTerm = "";
let toastTimer;

const app = document.querySelector("#app");

const navItems = [
  ["Overview","⌂"],
  ["POS","▣"],
  ["Orders","☷"],
  ["Kitchen","♨"],
  ["Tables","▦"],
  ["Menu","☰"],
  ["Customers","♙"],
  ["Inventory","▤"],
  ["Reports","▥"],
  ["Settings","⚙"]
];

function save(){
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function toast(message){
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove("show"),2500);
}

app.innerHTML = `
<div class="shell">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-mark">J</div>
      <div><b>JAYS BIRYANI</b><small>RESTAURANT MANAGEMENT</small></div>
    </div>
    <div class="restaurant-switch">
      <span class="dot"></span>
      <span>Jays Biryani</span>
      <span class="chevron">⌄</span>
    </div>
    <p class="nav-label">MAIN MENU</p>
    <nav>
      ${navItems.map(([name,icon])=>`
        <button class="nav-item ${name==="Overview"?"active":""}" data-page="${name}">
          <span>${icon}</span>${name}
        </button>
      `).join("")}
    </nav>
    <div class="sidebar-bottom">
      <div class="avatar">J</div>
      <div><b>Restaurant Admin</b><small>Jays Biryani</small></div>
    </div>
  </aside>

  <main class="main">
    <header class="topbar">
      <div>
        <span class="eyebrow">JAYS BIRYANI / <span id="crumb">OVERVIEW</span></span>
        <h1 id="page-title">Overview</h1>
      </div>
      <div class="top-actions">
        <span class="status"><i></i> ${supabase?"Client configured":"Demo mode"}</span>
        <span class="user-button">J&nbsp; Admin</span>
        <button id="sign-out" class="sign-out-btn" type="button">Sign out</button>
      </div>
    </header>
    <section id="content"></section>
    <footer>Jays Biryani <span>•</span> Restaurant Management System</footer>
  </main>
</div>
<div id="toast" class="toast"></div>
`;

const content = document.querySelector("#content");
const authScreen = document.createElement("div");
authScreen.id = "auth-screen";
authScreen.className = "auth-screen";
app.appendChild(authScreen);


async function syncDatabaseOrders(){
  if(!supabase)return;
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return;
  const {data:restaurant,error:restaurantError}=await supabase.from("restaurants")
    .select("id").eq("owner_id",user.id).maybeSingle();
  if(restaurantError||!restaurant)return;
  restaurantId=restaurant.id;
  const {data:rows,error}=await supabase.from("orders")
    .select("id,order_number,order_type,status,subtotal,total_amount,delivery_address,created_at,customers(full_name),order_items(item_name_snapshot,unit_price,quantity),restaurant_tables(table_name)")
    .eq("restaurant_id",restaurantId).order("created_at",{ascending:false}).limit(100);
  if(error){toast("Could not load online orders: "+error.message);return;}
  const statusNames={placed:"Placed",accepted:"Preparing",preparing:"Preparing",ready:"Ready",completed:"Completed",cancelled:"Cancelled"};
  state.orders=(rows||[]).map(o=>({
    id:o.id,number:o.order_number,type:o.order_type==="delivery"?"Delivery":o.order_type==="takeaway"?"Takeaway":"Dine in",
    table:o.restaurant_tables?.table_name||"",customer:o.customers?.full_name||"",
    address:o.delivery_address||"",items:(o.order_items||[]).map(i=>({name:i.item_name_snapshot,price:Number(i.unit_price),qty:Number(i.quantity)})),
    subtotal:Number(o.subtotal),tax:0,total:Number(o.total_amount),status:statusNames[o.status]||"Placed",createdAt:o.created_at
  }));
  save();
  if(currentPage)render();
}

function renderAuthLoading() {
  authScreen.innerHTML = `
    <div class="auth-card">
      <div class="auth-brand">
        <div class="auth-logo">J</div>
        <h2>Jays Biryani</h2>
        <p>RestaurantOS Owner Portal</p>
      </div>
      <p style="text-align:center">Checking your login...</p>
    </div>
  `;
}

function renderLogin(errorMessage = "") {
  authScreen.innerHTML = `
    <div class="auth-card">
      <div class="auth-brand">
        <div class="auth-logo">J</div>
        <h2>Jays Biryani</h2>
        <p>Sign in to your restaurant dashboard</p>
      </div>

      <form class="auth-form" id="auth-form">
        <label>
          Email address
          <input type="email" id="auth-email" required placeholder="Enter your email">
        </label>

        <label>
          Password
          <input type="password" id="auth-password" required placeholder="Enter your password">
        </label>

        <p class="auth-error">${safe(errorMessage)}</p>

        <button class="auth-submit" type="submit">Sign In</button>
      </form>

      <p class="auth-help">Authorized restaurant owners only.</p>
    </div>
  `;
}
function header(title,subtitle,action=""){
  return `<div class="page-intro">
    <div><h2>${title}</h2><p>${subtitle}</p></div>${action}
  </div>`;
}

function metric(label,value,sub,icon){
  return `<article class="metric">
    <div class="metric-top"><span>${label}</span><i>${icon}</i></div>
    <strong>${value}</strong><small class="muted">${sub}</small>
  </article>`;
}

function render(){
  document.querySelectorAll(".nav-item").forEach(button=>{
    button.classList.toggle("active",button.dataset.page===currentPage);
  });

  document.querySelector("#page-title").textContent=currentPage;
  document.querySelector("#crumb").textContent=currentPage.toUpperCase();

  const pages = {
    Overview:renderOverview,
    POS:renderPOS,
    Orders:renderOrders,
    Kitchen:renderKitchen,
    Tables:renderTables,
    Menu:renderMenu,
    Customers:renderCustomers,
    Inventory:renderInventory,
    Reports:renderReports,
    Settings:renderSettings
  };

  (pages[currentPage] || renderOverview)();
}

function renderOverview(){
  const today = new Date().toDateString();
  const todays = state.orders.filter(o=>new Date(o.createdAt).toDateString()===today);
  const sales = todays.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+Number(o.total),0);
  const pending = state.orders.filter(o=>["Placed","Preparing"].includes(o.status)).length;
  const available = state.tables.filter(t=>t.status==="Available").length;
  const recent = [...state.orders].slice(0,5);

  content.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">WELCOME TO YOUR WORKSPACE</span>
        <h2>Welcome to Jays Biryani 👋</h2>
        <p>Here's your restaurant activity at a glance.</p>
      </div>
      <span class="date-pill">${new Date().toLocaleDateString("en",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}</span>
    </div>

    <div class="metrics">
      ${metric("Today's order value",money(sales),"Excludes cancelled orders","↗")}
      ${metric("Orders today",todays.length,"Orders created today","▣")}
      ${metric("Available tables",available,`${state.tables.length} total tables`,"▦")}
      ${metric("Kitchen queue",pending,"Orders awaiting completion","♨")}
    </div>

    <div class="dashboard-grid">
      <article class="panel">
        <div class="panel-heading">
          <div><h3>Restaurant overview</h3><p>Your business at a glance</p></div>
          <span class="tag">TODAY</span>
        </div>
        <div class="welcome-card">
          <div class="welcome-icon">🍛</div>
          <div><b>Serving happiness, one biryani at a time.</b>
          <p>Manage orders, kitchen operations and your menu from one place.</p></div>
        </div>
        <div class="quick-stats">
          <div><span>Total menu items</span><b>${state.menu.length}</b></div>
          <div><span>Total orders</span><b>${state.orders.length}</b></div>
          <div><span>Kitchen active</span><b>${pending}</b></div>
        </div>
      </article>

      <article class="panel">
        <div class="panel-heading"><div><h3>Quick actions</h3><p>Common restaurant tasks</p></div></div>
        <div class="quick-actions">
          <button data-go="POS"><span>＋</span><div><b>Create new order</b><small>Start a customer order</small></div><i>→</i></button>
          <button data-go="Kitchen"><span>♨</span><div><b>Kitchen display</b><small>Manage food preparation</small></div><i>→</i></button>
          <button data-go="Menu"><span>☰</span><div><b>Manage menu</b><small>Update dishes and prices</small></div><i>→</i></button>
        </div>
      </article>
    </div>

    <article class="panel recent-panel">
      <div class="panel-heading">
        <div><h3>Recent orders</h3><p>Latest restaurant activity</p></div>
        <button class="text-btn" data-go="Orders">View all →</button>
      </div>
      ${recent.length?orderTable(recent):`<div class="empty-inline">No orders yet. Create your first order from POS.</div>`}
    </article>
    <div class="demo-note"><b>${restaurantId?"Database connected":"Demo mode"}</b><span>${restaurantId?"Customer website orders are loaded from Supabase. POS orders and inventory are still browser-local.":"Sign in to connect the owner portal. Until then, displayed POS data is stored only in this browser."}</span></div>
  `;
}

function renderPOS(){
  const categories=["All",...new Set(state.menu.map(m=>m.category))];
  const items=state.menu.filter(m=>
    m.available &&
    (categoryFilter==="All" || m.category===categoryFilter) &&
    m.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);

  content.innerHTML=`
    ${header("Point of sale","Create dine-in, takeaway and delivery orders.",`<span class="tag">${state.menu.length} MENU ITEMS</span>`)}
    <div class="pos-layout">
      <div class="pos-catalog">
        <div class="pos-tools">
          <input id="menu-search" class="search-input" placeholder="Search biryani, starters and drinks..." value="${safe(searchTerm)}">
          <div class="category-tabs">
            ${categories.map(c=>`<button class="category-tab ${categoryFilter===c?"selected":""}" data-category="${safe(c)}">${safe(c)}</button>`).join("")}
          </div>
        </div>
        <div class="product-grid">
          ${items.map(m=>`
            <button class="product-card" data-add="${safe(m.id)}">
              <span class="food-emoji">${m.emoji||"🍽️"}</span>
              <b>${safe(m.name)}</b>
              <small>${safe(m.desc||m.category)}</small>
              <strong>${money(m.price)}</strong>
              <span class="add-indicator">＋ Add to order</span>
            </button>
          `).join("") || `<div class="empty-inline">No dishes found.</div>`}
        </div>
      </div>

      <aside class="cart-panel">
        <div class="cart-title"><div><h3>Current order</h3><small>${cart.reduce((s,x)=>s+x.qty,0)} items</small></div><button class="text-btn" id="clear-cart">Clear</button></div>

        <div class="order-types">
          ${["Dine in","Takeaway","Delivery"].map(t=>`<button class="type-btn ${orderType===t?"selected":""}" data-type="${t}">${t}</button>`).join("")}
        </div>

        ${orderType==="Dine in"?`
          <label class="field-label">Select table
            <select id="table-select" class="field-input">
              <option value="">Choose a table</option>
              ${state.tables.filter(t=>t.status==="Available"||t.name===selectedTable).map(t=>`<option value="${t.name}" ${selectedTable===t.name?"selected":""}>${t.name} · ${t.seats} seats</option>`).join("")}
            </select>
          </label>
        `:`
          <label class="field-label">Customer name
            <input id="customer-name" class="field-input" placeholder="Customer name">
          </label>
          ${orderType==="Delivery"?`<label class="field-label">Delivery address<input id="delivery-address" class="field-input" placeholder="Customer address"></label>`:""}
        `}

        <div class="cart-items">
          ${cart.length?cart.map(x=>`
            <div class="cart-row">
              <div><b>${safe(x.name)}</b><small>${money(x.price)} each</small></div>
              <div class="qty-control">
                <button data-qty="${safe(x.id)}" data-delta="-1">−</button>
                <b>${x.qty}</b>
                <button data-qty="${safe(x.id)}" data-delta="1">＋</button>
              </div>
              <strong>${money(x.price*x.qty)}</strong>
            </div>
          `).join(""):`<div class="cart-empty"><span>🍛</span><b>Your order is empty</b><small>Add a dish to begin.</small></div>`}
        </div>

        <div class="cart-totals">
          <div><span>Subtotal</span><b>${money(subtotal)}</b></div>
          <div><span>Tax</span><b>${money(0)}</b></div>
          <div class="grand-total"><span>Total</span><strong>${money(subtotal)}</strong></div>
        </div>
        <button id="place-order" class="btn btn-primary checkout-btn" ${cart.length?"":"disabled"}>Place order · ${money(subtotal)}</button>
        <small class="cart-footnote">Local POS draft · not yet saved to the cloud</small>
      </aside>
    </div>
  `;
}

function orderTable(orders){
  return `<div class="table-wrap"><table>
    <thead><tr><th>ORDER</th><th>TYPE</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th>TIME</th></tr></thead>
    <tbody>${orders.map(o=>`
      <tr>
        <td><b>#${o.number}</b></td>
        <td>${safe(o.type)}</td>
        <td>${o.items.reduce((s,x)=>s+x.qty,0)} items</td>
        <td><b>${money(o.total)}</b></td>
        <td><span class="status-pill ${String(o.status).toLowerCase()}">${safe(o.status)}</span></td>
        <td>${new Date(o.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</td>
      </tr>
    `).join("")}</tbody>
  </table></div>`;
}

function renderOrders(){
  const orders=[...state.orders];
  content.innerHTML=`
    ${header("Orders","Track customer orders and their progress.",`<button class="btn btn-primary" data-go="POS">＋ New order</button>`)}
    <div class="filter-row"><span class="tag">${orders.length} TOTAL ORDERS</span></div>
    ${orders.length?orderTable(orders):`<div class="empty-state"><span>☷</span><h3>No orders yet</h3><p>Your new orders will appear here.</p><button class="btn btn-primary" data-go="POS">Create an order</button></div>`}
  `;
}

function renderKitchen(){
  const active=state.orders.filter(o=>["Placed","Preparing","Ready"].includes(o.status));
  content.innerHTML=`
    ${header("Kitchen display","Track incoming orders and food preparation.",`<span class="tag">${active.length} ACTIVE TICKETS</span>`)}
    <div class="kitchen-board">
      ${["Placed","Preparing","Ready"].map(status=>{
        const list=active.filter(o=>o.status===status);
        return `<section class="kitchen-column">
          <div class="kitchen-column-head"><h3>${status}</h3><span>${list.length}</span></div>
          ${list.map(o=>`
            <article class="ticket">
              <div class="ticket-head"><b>#${o.number}</b><small>${new Date(o.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small></div>
              <div class="ticket-meta">${safe(o.type)} ${o.table?"· "+safe(o.table):""}</div>
              ${o.items.map(i=>`<div class="ticket-item"><b>${i.qty} ×</b> ${safe(i.name)}</div>`).join("")}
              <button class="btn btn-primary ticket-action" data-status="${safe(o.id)}" data-next="${status==="Placed"?"Preparing":status==="Preparing"?"Ready":"Completed"}">${status==="Placed"?"Start preparing":status==="Preparing"?"Mark ready":"Complete order"}</button>
            </article>
          `).join("") || `<div class="column-empty">No ${status.toLowerCase()} orders</div>`}
        </section>`;
      }).join("")}
    </div>
  `;
}

function renderTables(){
  content.innerHTML=`
    ${header("Table management","Monitor restaurant seating and availability.",`<span class="tag">${state.tables.length} TABLES</span>`)}
    <div class="floor-grid">
      ${state.tables.map(t=>`
        <article class="floor-table ${t.status.toLowerCase()}">
          <div class="table-symbol">▦</div>
          <b>${safe(t.name)}</b>
          <small>${t.seats} seats</small>
          <span class="status-pill ${t.status.toLowerCase()}">${t.status}</span>
          <button class="text-btn" data-table-toggle="${t.id}">${t.status==="Available"?"Mark occupied":"Free table"}</button>
        </article>
      `).join("")}
    </div>
  `;
}

async function renderMenu(){
  if(!supabase||!restaurantId){
    content.innerHTML=`
      ${header("Menu management","Manage Jays Biryani dishes and prices.")}
      <div class="demo-note"><b>Database menu not loaded</b><span>Sign in and wait for the restaurant data to load before publishing customer menu items.</span></div>
    `;
    return;
  }
  content.innerHTML=`${header("Menu management","Review your database menu and choose which dishes customers can order online.")}<div class="empty-inline">Loading restaurant menu…</div>`;
  const {data:items,error}=await supabase.from("menu_items")
    .select("id,name,price,is_available,is_public,menu_categories(name)")
    .eq("restaurant_id",restaurantId).order("name");
  if(error){
    content.innerHTML=`${header("Menu management","Manage your customer-facing menu.")}<div class="empty-state"><h3>Could not load menu</h3><p>${safe(error.message)}</p></div>`;
    return;
  }
  const published=(items||[]).filter(x=>x.is_public&&x.is_available).length;
  content.innerHTML=`
    ${header("Menu management","Check each dish and price before publishing it to customers.",`<span class="tag">${published} PUBLISHED</span>`)}
    <div class="demo-note"><b>Important: verify prices first</b><span>Only publish dishes after confirming their names, portions and NPR prices. Unpublished dishes stay hidden from the public website.</span></div>
    <div class="table-wrap"><table>
      <thead><tr><th>DISH</th><th>CATEGORY</th><th>PRICE</th><th>AVAILABILITY</th><th>WEBSITE</th><th>ACTION</th></tr></thead>
      <tbody>${(items||[]).map(item=>`
        <tr>
          <td><b>${safe(item.name)}</b></td>
          <td>${safe(item.menu_categories?.name||"Other")}</td>
          <td>${money(item.price)}</td>
          <td><span class="status-pill ${item.is_available?"available":"cancelled"}">${item.is_available?"Available":"Unavailable"}</span></td>
          <td><span class="status-pill ${item.is_public?"available":"cancelled"}">${item.is_public?"Published":"Hidden"}</span></td>
          <td><button class="text-btn" data-publish-menu="${item.id}" data-public="${item.is_public}" ${item.is_available?"":"disabled"}>${item.is_public?"Unpublish":"Publish"}</button></td>
        </tr>`).join("")}</tbody>
    </table></div>
  `;
}

function renderCustomers(){
  const customers=[...new Set(state.orders.map(o=>o.customer).filter(Boolean))];
  content.innerHTML=`
    ${header("Customers","Customers recorded through practice orders.")}
    <div class="metrics">${metric("Customer names",customers.length,"Unique names in this browser","♙")}${metric("Total orders",state.orders.length,"All recorded orders","▣")}</div>
    <div class="panel recent-panel"><h3>Customer list</h3>
      ${customers.length?customers.map(name=>`<div class="report-line"><span>${safe(name)}</span><b>${state.orders.filter(o=>o.customer===name).length} orders</b></div>`).join(""):`<div class="empty-inline">Customer names will appear here when entered at checkout.</div>`}
    </div>
  `;
}

async function renderInventory(){
  if(!supabase||!restaurantId){
    content.innerHTML=`
      ${header("Inventory","Manage ingredients, stock levels and wastage.")}
      <div class="empty-state"><span>▤</span><h3>Connect your owner account</h3><p>Sign in to load the restaurant's private inventory records.</p></div>
    `;
    return;
  }

  content.innerHTML=`${header("Inventory","Track ingredient quantities, stock costs and low-stock items.")}<div class="empty-inline">Loading inventory…</div>`;
  const [itemsResult,movementsResult]=await Promise.all([
    supabase.from("inventory_items")
      .select("id,name,unit,current_stock,minimum_stock,unit_cost,supplier_name,is_active,updated_at")
      .eq("restaurant_id",restaurantId).eq("is_active",true).order("name"),
    supabase.from("inventory_movements")
      .select("id,item_id,movement_type,quantity,unit_cost,note,created_at")
      .eq("restaurant_id",restaurantId).order("created_at",{ascending:false}).limit(8)
  ]);

  if(itemsResult.error||movementsResult.error){
    const message=itemsResult.error?.message||movementsResult.error?.message||"Could not load inventory.";
    content.innerHTML=`${header("Inventory","Track ingredients and stock levels.")}<div class="empty-state"><h3>Inventory could not be loaded</h3><p>${safe(message)}</p></div>`;
    return;
  }

  inventoryItems=itemsResult.data||[];
  inventoryMovements=movementsResult.data||[];
  const lowStock=inventoryItems.filter(item=>Number(item.current_stock)<=Number(item.minimum_stock));
  const stockValue=inventoryItems.reduce((sum,item)=>sum+Number(item.current_stock)*Number(item.unit_cost),0);
  const unitOptions=["kg","g","litre","ml","pcs","packet","bottle"];
  const itemOptions=inventoryItems.map(item=>`<option value="${item.id}">${safe(item.name)} · ${safe(item.current_stock)} ${safe(item.unit)} available</option>`).join("");

  content.innerHTML=`
    ${header("Inventory","Track ingredient quantities, stock costs and low-stock items.",`<button class="btn btn-light" data-inventory-refresh>↻ Refresh</button>`)}
    <div class="metrics">
      ${metric("Active ingredients",inventoryItems.length,"Items being tracked","▤")}
      ${metric("Low stock",lowStock.length,"At or below minimum level","!")}
      ${metric("Stock value",money(stockValue),"Estimated at recorded unit cost","NPR")}
      ${metric("Recent movements",inventoryMovements.length,"Latest stock transactions","↕")}
    </div>
    <div class="inventory-workspace">
      <article class="panel">
        <div class="panel-heading"><div><h3>Add an ingredient</h3><p>Create a stock item with its opening quantity.</p></div></div>
        <form id="inventory-add-form" class="inventory-form">
          <label class="field-label">Ingredient name<input class="field-input" name="name" required maxlength="120" placeholder="e.g. Basmati rice"></label>
          <div class="inventory-form-row">
            <label class="field-label">Unit<select class="field-input" name="unit">${unitOptions.map(unit=>`<option value="${unit}">${unit}</option>`).join("")}</select></label>
            <label class="field-label">Opening stock<input class="field-input" name="opening_stock" type="number" min="0" step="0.001" value="0"></label>
          </div>
          <div class="inventory-form-row">
            <label class="field-label">Minimum stock<input class="field-input" name="minimum_stock" type="number" min="0" step="0.001" value="0"></label>
            <label class="field-label">Cost per unit (NPR)<input class="field-input" name="unit_cost" type="number" min="0" step="0.01" value="0"></label>
          </div>
          <label class="field-label">Supplier name (optional)<input class="field-input" name="supplier_name" maxlength="120" placeholder="Supplier / shop"></label>
          <button class="btn btn-primary" type="submit">＋ Add ingredient</button>
        </form>
      </article>
      <article class="panel">
        <div class="panel-heading"><div><h3>Record stock movement</h3><p>Record a purchase, ingredient usage or wastage.</p></div></div>
        ${inventoryItems.length?`
          <form id="inventory-movement-form" class="inventory-form">
            <label class="field-label">Ingredient<select class="field-input" name="item_id" required>${itemOptions}</select></label>
            <label class="field-label">Movement type<select class="field-input" name="movement_type"><option value="purchase">Purchase / restock</option><option value="usage">Kitchen usage</option><option value="waste">Wastage</option></select></label>
            <div class="inventory-form-row">
              <label class="field-label">Quantity<input class="field-input" name="quantity" type="number" min="0.001" step="0.001" required placeholder="0.000"></label>
              <label class="field-label">Purchase cost / unit<input class="field-input" name="unit_cost" type="number" min="0" step="0.01" value="0"></label>
            </div>
            <label class="field-label">Note (optional)<input class="field-input" name="note" maxlength="250" placeholder="Invoice, reason or note"></label>
            <button class="btn btn-primary" type="submit">Save stock movement</button>
          </form>
        `:`<div class="empty-inline">Add your first ingredient to start recording stock movements.</div>`}
      </article>
    </div>

    <article class="panel inventory-panel">
      <div class="panel-heading"><div><h3>Ingredient stock</h3><p>Current quantities and reorder thresholds.</p></div><span class="tag">${inventoryItems.length} ITEMS</span></div>
      ${inventoryItems.length?`
        <div class="table-wrap"><table>
          <thead><tr><th>INGREDIENT</th><th>IN STOCK</th><th>MINIMUM</th><th>COST / UNIT</th><th>SUPPLIER</th><th>STATUS</th></tr></thead>
          <tbody>${inventoryItems.map(item=>{
            const low=Number(item.current_stock)<=Number(item.minimum_stock);
            return `<tr>
              <td><b>${safe(item.name)}</b></td>
              <td><b>${safe(item.current_stock)} ${safe(item.unit)}</b></td>
              <td>${safe(item.minimum_stock)} ${safe(item.unit)}</td>
              <td>${money(item.unit_cost)}</td>
              <td>${safe(item.supplier_name||"—")}</td>
              <td><span class="status-pill ${low?"cancelled":"available"}">${low?"Low stock":"In stock"}</span></td>
            </tr>`;
          }).join("")}</tbody>
        </table></div>
      `:`<div class="empty-inline">No ingredients added yet. Use the form above to create your stock list.</div>`}
    </article>

    <article class="panel inventory-panel">
      <div class="panel-heading"><div><h3>Recent stock movements</h3><p>Purchases, usage and wastage recorded in the system.</p></div></div>
      ${inventoryMovements.length?`
        <div class="table-wrap"><table>
          <thead><tr><th>DATE</th><th>INGREDIENT</th><th>TYPE</th><th>QUANTITY</th><th>NOTE</th></tr></thead>
          <tbody>${inventoryMovements.map(move=>{
            const item=inventoryItems.find(x=>x.id===move.item_id);
            return `<tr>
              <td>${new Date(move.created_at).toLocaleString("en-NP",{dateStyle:"medium",timeStyle:"short"})}</td>
              <td><b>${safe(item?.name||"Ingredient")}</b></td>
              <td>${safe(move.movement_type)}</td>
              <td>${safe(move.quantity)} ${safe(item?.unit||"")}</td>
              <td>${safe(move.note||"—")}</td>
            </tr>`;
          }).join("")}</tbody>
        </table></div>
      `:`<div class="empty-inline">No stock movements recorded yet.</div>`}
    </article>
  `;
}

function renderReports(){
  const total=state.orders.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+Number(o.total),0);
  content.innerHTML=`
    ${header("Reports","A summary of your browser-based practice data.")}
    <div class="metrics">
      ${metric("Total orders",state.orders.length,"All recorded orders","▣")}
      ${metric("Order value",money(total),"Excludes cancelled orders","↗")}
      ${metric("Average order",money(state.orders.length?total/state.orders.length:0),"Average order value","◷")}
      ${metric("Menu items",state.menu.length,"Configured dishes","☰")}
    </div>
    <article class="panel report-panel"><h3>Order status summary</h3>
      ${["Placed","Preparing","Ready","Completed","Cancelled"].map(s=>`
        <div class="report-line"><span>${s}</span><div><i style="width:${state.orders.length?state.orders.filter(o=>o.status===s).length/state.orders.length*100:0}%"></i></div><b>${state.orders.filter(o=>o.status===s).length}</b></div>
      `).join("")}
    </article>
  `;
}

function renderSettings(){
  content.innerHTML=`
    ${header("Settings","Restaurant workspace and connection information.")}
    <div class="settings-grid">
      <article class="panel">
        <h3>Restaurant information</h3>
        <label class="field-label">Restaurant name<input class="field-input" value="Jays Biryani" disabled></label>
        <label class="field-label">Currency<input class="field-input" value="NPR · Nepalese Rupee" disabled></label>
        <label class="field-label">Timezone<input class="field-input" value="Asia/Kathmandu" disabled></label>
      </article>
      <article class="panel">
        <h3>Database connection</h3>
        <div class="connection-state"><i class="${supabase?"connected":"disconnected"}"></i>
          <div><b>${supabase?"Supabase client initialized":"Demo mode"}</b>
          <small>${!supabase?"Supabase credentials are not configured.":restaurantId?"Owner session connected. Online orders and menu publishing use Supabase; POS orders and inventory are not yet cloud-backed.":"Credentials are configured. Sign in to connect this restaurant workspace."}</small></div>
        </div>
        <p class="security-note">Never put a service-role or secret key in frontend code. Database access must be protected with authentication and Row Level Security.</p>
      </article>
    </div>
    <div class="demo-note"><b>Browser demo data</b><span>Orders are currently stored in this browser. Resetting removes this browser's practice data only.</span><button id="reset-demo" class="btn btn-danger">Reset demo</button></div>
  `;
}

function addToCart(id){
  const item=state.menu.find(m=>m.id===id);
  if(!item)return;
  const existing=cart.find(x=>x.id===id);
  if(existing)existing.qty++;
  else cart.push({...item,qty:1});
  renderPOS();
}

function placeOrder(){
  if(!cart.length)return;
  if(orderType==="Dine in"&&!selectedTable){
    toast("Please select a table.");
    return;
  }

  const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);
  const id=crypto.randomUUID?crypto.randomUUID():String(Date.now());

  const order={
    id,
    number:1001+state.orders.length,
    type:orderType,
    table:orderType==="Dine in"?selectedTable:"",
    customer:document.querySelector("#customer-name")?.value.trim()||"",
    address:document.querySelector("#delivery-address")?.value.trim()||"",
    items:cart.map(({id,name,price,qty})=>({id,name,price,qty})),
    subtotal,
    tax:0,
    total:subtotal,
    status:"Placed",
    createdAt:new Date().toISOString()
  };

  state.orders.push(order);

  if(order.table){
    const table=state.tables.find(t=>t.name===order.table);
    if(table)table.status="Occupied";
  }

  save();
  cart=[];
  selectedTable="";
  currentPage="Orders";
  render();
  toast(`Order #${order.number} created.`);
}

async function updateOrder(id,next){
  const order=state.orders.find(o=>o.id===id);
  if(!order)return;
  const dbStatus={Placed:"placed",Preparing:"preparing",Ready:"ready",Completed:"completed",Cancelled:"cancelled"}[next]||"placed";
  if(supabase&&restaurantId&&/^[0-9a-f-]{36}$/i.test(id)){
    const {error}=await supabase.from("orders").update({status:dbStatus}).eq("id",id).eq("restaurant_id",restaurantId);
    if(error){toast("Could not update order: "+error.message);return;}
    await syncDatabaseOrders();
    toast("Order #"+order.number+": "+next);
    return;
  }
  order.status=next;
  if(next==="Completed"&&order.table){
    const table=state.tables.find(t=>t.name===order.table);
    if(table)table.status="Available";
  }
  save();render();toast("Order #"+order.number+": "+next);
}

document.addEventListener("click",async e=>{
  const nav=e.target.closest("[data-page]");
  if(nav){currentPage=nav.dataset.page;render();return;}

  const go=e.target.closest("[data-go]");
  if(go){currentPage=go.dataset.go;render();return;}

  const add=e.target.closest("[data-add]");
  if(add){addToCart(add.dataset.add);return;}

  const category=e.target.closest("[data-category]");
  if(category){categoryFilter=category.dataset.category;renderPOS();return;}

  const type=e.target.closest("[data-type]");
  if(type){orderType=type.dataset.type;renderPOS();return;}

  const qty=e.target.closest("[data-qty]");
  if(qty){
    const item=cart.find(x=>x.id===qty.dataset.qty);
    if(item){
      item.qty+=Number(qty.dataset.delta);
      if(item.qty<=0)cart=cart.filter(x=>x.id!==item.id);
    }
    renderPOS();
    return;
  }

  const inventoryRefresh=e.target.closest("[data-inventory-refresh]");
  if(inventoryRefresh){renderInventory();return;}

  const next=e.target.closest("[data-next]");
  if(next){updateOrder(next.dataset.status,next.dataset.next);return;}

  const publish=e.target.closest("[data-publish-menu]");
  if(publish){
    const makePublic=publish.dataset.public!=="true";
    const {error}=await supabase.from("menu_items").update({is_public:makePublic}).eq("id",publish.dataset.publishMenu).eq("restaurant_id",restaurantId);
    if(error){toast("Could not update website menu: "+error.message);return;}
    toast(makePublic?"Dish published on the website.":"Dish hidden from the website.");
    renderMenu();return;
  }

  const toggle=e.target.closest("[data-toggle-menu]");
  if(toggle){
    const item=state.menu.find(x=>x.id===toggle.dataset.toggleMenu);
    if(item)item.available=!item.available;
    save();render();return;
  }

  const tableToggle=e.target.closest("[data-table-toggle]");
  if(tableToggle){
    const table=state.tables.find(t=>t.id===Number(tableToggle.dataset.tableToggle));
    if(table)table.status=table.status==="Available"?"Occupied":"Available";
    save();render();return;
  }

  if(e.target.id==="place-order")placeOrder();

  if(e.target.id==="clear-cart"){cart=[];renderPOS();}

  if(e.target.id==="add-menu"){
    const name=prompt("Dish name:");
    if(!name?.trim())return;
    const price=Number(prompt("Price in NPR:","250"));
    if(!Number.isFinite(price)||price<0){toast("Enter a valid price.");return;}
    const category=prompt("Category:","Biryani")||"Other";
    state.menu.push({
      id:`m${Date.now()}`,name:name.trim(),price,category,
      emoji:"🍛",available:true,desc:""
    });
    save();render();toast("Dish added.");return;
  }

  if(e.target.id==="reset-demo"&&confirm("Reset all browser demo data?")){
    localStorage.removeItem(STORE_KEY);
    state={
      menu:defaultMenu,
      tables:defaultTables,
      orders:[],
      customers:[]
    };
    cart=[];
    save();render();toast("Demo data reset.");
  }
});
document.addEventListener("submit", async e => {
  if (!["auth-form","inventory-add-form","inventory-movement-form"].includes(e.target.id)) return;
  e.preventDefault();

  if(e.target.id==="auth-form"){
    if (!supabase) return;
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const button = e.target.querySelector(".auth-submit");
    button.disabled = true;
    button.textContent = "Signing in...";
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) renderLogin(error.message);
    return;
  }

  if(!supabase||!restaurantId){toast("Sign in before managing inventory.");return;}
  const form=e.target;
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;

  try{
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user)throw userError||new Error("Your owner session has expired. Sign in again.");

    if(form.id==="inventory-add-form"){
      const name=form.elements.name.value.trim();
      const unit=form.elements.unit.value;
      const opening=Number(form.elements.opening_stock.value||0);
      const minimum=Number(form.elements.minimum_stock.value||0);
      const unitCost=Number(form.elements.unit_cost.value||0);
      const supplier=form.elements.supplier_name.value.trim();
      if(!name||opening<0||minimum<0||unitCost<0)throw new Error("Check the ingredient details and quantities.");
      const {data:item,error}=await supabase.from("inventory_items").insert({
        restaurant_id:restaurantId,name,unit,current_stock:0,minimum_stock:minimum,
        unit_cost:unitCost,supplier_name:supplier||null
      }).select("id").single();
      if(error)throw error;
      if(opening>0){
        const {error:movementError}=await supabase.from("inventory_movements").insert({
          restaurant_id:restaurantId,item_id:item.id,movement_type:"purchase",
          quantity:opening,unit_cost:unitCost,note:"Opening stock",created_by:user.id
        });
        if(movementError){
          toast("Ingredient added, but opening stock was not recorded. Add it using Record stock movement.");
          await renderInventory();
          return;
        }
      }
      toast("Ingredient added to inventory.");
      await renderInventory();
      return;
    }

    const itemId=form.elements.item_id.value;
    const movementType=form.elements.movement_type.value;
    const quantity=Number(form.elements.quantity.value);
    const unitCost=Number(form.elements.unit_cost.value||0);
    const note=form.elements.note.value.trim();
    if(!itemId||!Number.isFinite(quantity)||quantity<=0||unitCost<0)throw new Error("Enter a valid ingredient and quantity.");
    const {error}=await supabase.from("inventory_movements").insert({
      restaurant_id:restaurantId,item_id:itemId,movement_type:movementType,
      quantity,unit_cost:movementType==="purchase"?unitCost:0,
      note:note||null,created_by:user.id
    });
    if(error)throw error;
    if(movementType==="purchase"&&unitCost>0){
      const {error:costError}=await supabase.from("inventory_items")
        .update({unit_cost:unitCost,updated_at:new Date().toISOString()})
        .eq("id",itemId).eq("restaurant_id",restaurantId);
      if(costError){
        toast("Stock movement saved, but the unit cost could not be updated.");
        await renderInventory();
        return;
      }
    }
    toast(movementType==="purchase"?"Stock restocked.":movementType==="usage"?"Kitchen usage recorded.":"Wastage recorded.");
    await renderInventory();
  }catch(error){
    toast(error.message||"Could not save inventory changes.");
    button.disabled=false;
  }
});
document.addEventListener("change",e=>{
  if(e.target.id==="table-select")selectedTable=e.target.value;
});

document.addEventListener("input",e=>{
  if(e.target.id==="menu-search"){
    const position=e.target.selectionStart;
    searchTerm=e.target.value;
    renderPOS();
    const input=document.querySelector("#menu-search");
    input.focus();
    input.setSelectionRange(position,position);
  }
});
async function initializeAuth() {
  if (!supabase) {
    renderLogin("Supabase is not configured. Please check config.js.");
    return;
  }

  renderAuthLoading();

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    renderLogin(error.message);
    return;
  }
document.addEventListener("click", async e => {
  if (!e.target.closest("#sign-out")) return;

  if (!supabase) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    toast("Sign out failed: " + error.message);
  }
});
  if (data.session) {
    authScreen.style.display = "none";
    await syncDatabaseOrders();
  } else {
    authScreen.style.display = "grid";
    renderLogin();
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) {
      authScreen.style.display = "none";
      syncDatabaseOrders();
    } else {
      authScreen.style.display = "grid";
      renderLogin();
    }
  });
}
initializeAuth();
