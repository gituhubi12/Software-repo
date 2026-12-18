import "./style.css";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const STORE_KEY = "restaurantos-demo-v1";
const money = n => new Intl.NumberFormat("en-NP", {
  style: "currency", currency: "NPR", maximumFractionDigits: 0
}).format(Number(n || 0));
const safe = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])
);

const biryaniMenu = [
  {id:"jb1",name:"Jays Chicken Biryani",category:"Signature Biryani",price:380,available:true,emoji:"🍛",desc:"Aromatic basmati rice, tender chicken and house spices"},
  {id:"jb2",name:"Jays Special Biryani",category:"Signature Biryani",price:480,available:true,emoji:"🍛",desc:"Our signature layered biryani with rich house masala"},
  {id:"jb3",name:"Mutton Biryani",category:"Signature Biryani",price:520,available:true,emoji:"🍛",desc:"Slow-cooked mutton with fragrant basmati rice"},
  {id:"jb4",name:"Veg Dum Biryani",category:"Signature Biryani",price:300,available:true,emoji:"🥘",desc:"Seasonal vegetables, herbs and dum-cooked rice"},
  {id:"jb5",name:"Chicken 65",category:"Starters & Sides",price:260,available:true,emoji:"🍗",desc:"Crispy spicy chicken bites"},
  {id:"jb6",name:"Chicken Tikka",category:"Starters & Sides",price:320,available:true,emoji:"🍢",desc:"Grilled chicken tikka with house seasoning"},
  {id:"jb7",name:"Raita",category:"Starters & Sides",price:70,available:true,emoji:"🥣",desc:"Cool yoghurt and cucumber accompaniment"},
  {id:"jb8",name:"Fresh Salad",category:"Starters & Sides",price:90,available:true,emoji:"🥗",desc:"Fresh seasonal salad"},
  {id:"jb9",name:"Butter Naan",category:"Extras",price:80,available:true,emoji:"🫓",desc:"Soft naan finished with butter"},
  {id:"jb10",name:"Extra Basmati Rice",category:"Extras",price:120,available:true,emoji:"🍚",desc:"A serving of fragrant basmati rice"},
  {id:"jb11",name:"Mango Lassi",category:"Drinks",price:160,available:true,emoji:"🥭",desc:"Chilled mango yoghurt drink"},
  {id:"jb12",name:"Soft Drink",category:"Drinks",price:80,available:true,emoji:"🥤",desc:"Chilled soft drink"}
];

const freshSeed = {
  menu: biryaniMenu,
  tables: Array.from({length:12},(_,i)=>({
    id:i+1,name:`T${String(i+1).padStart(2,"0")}`,
    seats:i<4?2:i<9?4:6,status:"Available"
  })),
  orders: [],
  customers: []
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    const merged = {...freshSeed,...saved};
    // Replace only the original sample menu; preserve saved orders, tables and customers.
    if (Array.isArray(merged.menu) && merged.menu.some(x => x.name === "Chicken Momo")) {
      merged.menu = biryaniMenu;
    }
    return merged;
  } catch {
    return structuredClone(freshSeed);
  }
}
let state = loadState();
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

const navItems = [
  ["Overview","⌂"],["POS","▣"],["Orders","☷"],["Kitchen","♨"],
  ["Tables","▦"],["Menu","☰"],["Customers","♙"],["Inventory","▤"],
  ["Reports","▥"],["Settings","⚙"]
];
let currentPage = "Overview";
let cart = [];
let categoryFilter = "All";
let searchTerm = "";
let orderType = "Dine in";
let selectedTable = "";
let toastTimer;

const app = document.querySelector("#app");
app.innerHTML = `
<div class="app-shell">
  <aside class="sidebar">
    <div class="brand-lockup">
      <div class="brand-emblem">J<span>•</span></div>
      <div><b>JAYS BIRYANI</b><small>RESTAURANTOS</small></div>
    </div>
    <div class="restaurant-switch"><span class="live-dot"></span><span>Jays Biryani</span><span class="switch-chevron">⌄</span></div>
    <div class="nav-caption">RESTAURANT</div>
    <nav class="navigation">
      ${navItems.map(([name,icon])=>`
        <button class="nav-item ${name===currentPage?"active":""}" data-page="${name}">
          <span class="nav-icon">${icon}</span><span>${name}</span>
          ${name==="Orders"?'<i class="nav-count" id="nav-order-count">0</i>':""}
        </button>`).join("")}
    </nav>
    <div class="sidebar-bottom">
      <div class="avatar">J</div>
      <div class="admin-copy"><b>Restaurant Admin</b><small>Jays Biryani workspace</small></div>
      <span class="more-dots">•••</span>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <div class="mobile-brand"><span class="brand-emblem small-emblem">J<span>•</span></span><b>JAYS BIRYANI</b></div>
      <div class="breadcrumb">JAYS BIRYANI <span>/</span> <b id="crumb">OVERVIEW</b></div>
      <div class="topbar-right">
        <span class="connection-chip"><i></i>${supabase?"SUPABASE CLIENT SET":"LOCAL DEMO"}</span>
        <div class="top-admin"><span class="admin-avatar">J</span><span>Admin</span><span>⌄</span></div>
      </div>
    </header>
    <section id="content" class="page-content"></section>
    <footer class="app-footer"><span>JAYS BIRYANI</span> · RestaurantOS <span class="footer-note">Built for better service.</span></footer>
  </main>
</div>
<div id="toast" class="toast"></div>`;

const content = document.querySelector("#content");
const todayLabel = () => new Intl.DateTimeFormat("en", {
  weekday:"long",month:"long",day:"numeric",year:"numeric"
}).format(new Date());

function toast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove("show"),2600);
}
function go(page) { currentPage=page; render(); }
function intro(kicker,title,description,action="") {
  return `<div class="page-intro"><div><div class="section-kicker">${kicker}</div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
function stat(label,value,note,icon) {
  return `<article class="stat-card"><div class="stat-head"><span>${label}</span><i>${icon}</i></div><strong>${value}</strong><small>${note}</small></article>`;
}
function statusPill(status) {
  return `<span class="status-pill ${safe(status).toLowerCase().replace(/\s/g,"-")}">${safe(status)}</span>`;
}
function render() {
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===currentPage));
  document.querySelector("#crumb").textContent=currentPage.toUpperCase();
  const count=state.orders.filter(o=>["Placed","Preparing","Ready"].includes(o.status)).length;
  const navCount=document.querySelector("#nav-order-count");
  if(navCount) navCount.textContent=count;
  ({
    Overview:renderOverview,POS:renderPOS,Orders:renderOrders,Kitchen:renderKitchen,
    Tables:renderTables,Menu:renderMenu,Customers:renderCustomers,
    Inventory:renderInventory,Reports:renderReports,Settings:renderSettings
  }[currentPage] || renderOverview)();
}

function renderOverview() {
  const today=new Date().toDateString();
  const todays=state.orders.filter(o=>new Date(o.createdAt).toDateString()===today);
  const sales=todays.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+Number(o.total||0),0);
  const pending=state.orders.filter(o=>["Placed","Preparing"].includes(o.status)).length;
  const available=state.tables.filter(t=>t.status==="Available").length;
  const recent=[...state.orders].slice(-5).reverse();
  const topItems=state.menu.slice(0,4);
  content.innerHTML=`
    <div class="hero-welcome">
      <div><div class="section-kicker">YOUR RESTAURANT AT A GLANCE</div>
        <h1>Good ${new Date().getHours()<12?"morning":new Date().getHours()<18?"afternoon":"evening"}, team.</h1>
        <p>Here’s the latest from your Jays Biryani workspace.</p>
      </div>
      <div class="today-card"><span>BUSINESS DATE</span><b>${todayLabel()}</b><small><i></i> Service workspace active</small></div>
    </div>
    <div class="stats-grid">
      ${stat("TODAY'S SALES",money(sales),"From today's recorded orders","↗")}
      ${stat("ORDERS TODAY",todays.length,"Orders created today","▣")}
      ${stat("ACTIVE ORDERS",pending,"Waiting or being prepared","◷")}
      ${stat("TABLES AVAILABLE",available,`Out of ${state.tables.length} tables`,"▦")}
    </div>
    <div class="dashboard-columns">
      <article class="surface-card sales-card">
        <div class="card-heading"><div><span class="section-kicker">PERFORMANCE</span><h2>Today's sales</h2><p>Sales recorded in this browser demo</p></div><span class="gold-tag">TODAY</span></div>
        <div class="sales-number">${money(sales)}</div>
        <div class="sales-sub">${todays.length} order${todays.length===1?"":"s"} recorded</div>
        <div class="bar-chart">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d,i)=>`
          <div class="bar-col"><span style="height:${todays.length?Math.max(10,[34,55,42,70,52,92,66][i]):8}%"></span><small>${d}</small></div>`).join("")}</div>
        <div class="chart-footnote">Weekly visual guide · connect reporting data in the next integration stage</div>
      </article>
      <article class="surface-card actions-card">
        <div class="card-heading"><div><span class="section-kicker">SHORTCUTS</span><h2>Quick actions</h2><p>Keep service moving</p></div></div>
        <button class="action-row" data-go="POS"><span class="action-icon">＋</span><span><b>Create new order</b><small>Open the point of sale</small></span><i>↗</i></button>
        <button class="action-row" data-go="Kitchen"><span class="action-icon">♨</span><span><b>Kitchen queue</b><small>Check active preparation</small></span><i>↗</i></button>
        <button class="action-row" data-go="Menu"><span class="action-icon">☷</span><span><b>Manage menu</b><small>Update dishes and prices</small></span><i>↗</i></button>
      </article>
    </div>
    <div class="lower-grid">
      <article class="surface-card recent-card"><div class="card-heading"><div><span class="section-kicker">SERVICE ACTIVITY</span><h2>Recent orders</h2></div><button class="subtle-link" data-go="Orders">View all →</button></div>
        ${recent.length?orderTable(recent):`<div class="empty-block"><span>☷</span><b>No orders yet</b><small>Your new POS orders will appear here.</small><button class="btn btn-gold" data-go="POS">Start an order</button></div>`}
      </article>
      <article class="surface-card popular-card"><div class="card-heading"><div><span class="section-kicker">MENU SETUP</span><h2>Featured dishes</h2></div><span class="gold-tag">MENU</span></div>
        ${topItems.map((m,i)=>`<div class="featured-item"><span class="dish-emoji">${m.emoji}</span><span><b>${safe(m.name)}</b><small>${safe(m.category)}</small></span><strong>${money(m.price)}</strong></div>`).join("")}
        <button class="subtle-link menu-link" data-go="Menu">Manage full menu →</button>
      </article>
    </div>
    <div class="demo-banner"><b>DEMO DATA</b><span>This version still stores practice orders in this browser. Supabase is configured as a client only; cloud order saving and customer checkout are the next engineering stage.</span></div>`;
}

function orderTable(orders) {
  return `<div class="table-scroll"><table><thead><tr><th>ORDER</th><th>ORDER TYPE</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th>TIME</th></tr></thead><tbody>
  ${orders.map(o=>`<tr><td><b class="order-number">#${o.number}</b></td><td>${safe(o.type)}</td><td>${(o.items||[]).reduce((s,x)=>s+x.qty,0)} items</td><td><b>${money(o.total)}</b></td><td>${statusPill(o.status)}</td><td>${new Date(o.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</td></tr>`).join("")}
  </tbody></table></div>`;
}

function renderPOS() {
  const cats=["All",...new Set(state.menu.map(m=>m.category))];
  const items=state.menu.filter(m=>m.available&&(categoryFilter==="All"||m.category===categoryFilter)&&m.name.toLowerCase().includes(searchTerm.toLowerCase()));
  const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);
  content.innerHTML=`
    ${intro("ORDER MANAGEMENT","Point of sale","Build a dine-in, takeaway or delivery order.",`<span class="gold-tag">${state.menu.length} MENU ITEMS</span>`)}
    <div class="pos-workspace">
      <div class="menu-browser surface-card">
        <div class="menu-browser-head"><div><span class="section-kicker">JAYS BIRYANI MENU</span><h2>What are we serving?</h2></div><span class="live-menu-dot">● AVAILABLE MENU</span></div>
        <input id="menu-search" class="search-field" placeholder="Search biryani, sides, drinks..." value="${safe(searchTerm)}">
        <div class="category-filter">${cats.map(c=>`<button class="filter-chip ${categoryFilter===c?"selected":""}" data-category="${safe(c)}">${safe(c)}</button>`).join("")}</div>
        <div class="pos-product-grid">${items.map(m=>`
          <button class="pos-product" data-add="${m.id}">
            <span class="pos-product-emoji">${m.emoji||"🍽️"}</span><span class="product-category">${safe(m.category)}</span>
            <b>${safe(m.name)}</b><small>${safe(m.desc||"Prepared fresh to order")}</small>
            <span class="product-bottom"><strong>${money(m.price)}</strong><i>＋</i></span>
          </button>`).join("")||`<div class="empty-inline">No menu items found.</div>`}</div>
      </div>
      <aside class="checkout-card surface-card">
        <div class="checkout-heading"><div><span class="section-kicker">CURRENT TICKET</span><h2>New order</h2></div><button class="subtle-link" id="clear-cart">Clear</button></div>
        <div class="order-type-tabs">${["Dine in","Takeaway","Delivery"].map(t=>`<button class="${orderType===t?"selected":""}" data-type="${t}">${t}</button>`).join("")}</div>
        ${orderType==="Dine in"?`<label class="field-label">TABLE<select id="table-select" class="input-field"><option value="">Select table</option>${state.tables.filter(t=>t.status==="Available"||t.name===selectedTable).map(t=>`<option value="${t.name}" ${selectedTable===t.name?"selected":""}>${t.name} · ${t.seats} seats</option>`).join("")}</select></label>`:`<label class="field-label">CUSTOMER NAME<input id="customer-name" class="input-field" placeholder="Enter customer name"></label>`}
        <div class="cart-list">${cart.length?cart.map(x=>`<div class="cart-line"><div><b>${safe(x.name)}</b><small>${money(x.price)} each</small><div class="quantity-stepper"><button data-qty="${x.id}" data-delta="-1">−</button><b>${x.qty}</b><button data-qty="${x.id}" data-delta="1">＋</button></div></div><strong>${money(x.price*x.qty)}</strong></div>`).join(""):`<div class="cart-empty"><span>🍛</span><b>Your ticket is empty</b><small>Select dishes to start this order.</small></div>`}</div>
        <div class="checkout-total"><div><span>Subtotal</span><b>${money(subtotal)}</b></div><div><span>Tax</span><b>${money(0)}</b></div><div class="total-line"><span>TOTAL DUE</span><strong>${money(subtotal)}</strong></div></div>
        <button id="place-order" class="btn btn-gold checkout-button" ${cart.length?"":"disabled"}>Place order <span>${money(subtotal)}</span></button>
        <small class="checkout-disclaimer">Practice checkout · no payment is collected</small>
      </aside>
    </div>`;
}

function renderOrders() {
  const orders=[...state.orders].reverse();
  content.innerHTML=`${intro("SERVICE MANAGEMENT","Orders","Review incoming orders and follow their progress.",`<button class="btn btn-gold" data-go="POS">＋ New order</button>`)}
  <div class="list-toolbar"><span>${orders.length} total orders</span><span>Browser demo order history</span></div>
  ${orders.length?orderTable(orders):`<div class="surface-card empty-block large-empty"><span>☷</span><b>No orders received</b><small>Create an order in POS to see it here.</small><button class="btn btn-gold" data-go="POS">Create first order</button></div>`}`;
}

function renderKitchen() {
  const active=state.orders.filter(o=>["Placed","Preparing","Ready"].includes(o.status));
  content.innerHTML=`${intro("BACK OF HOUSE","Kitchen display","A clear view of tickets moving through preparation.",`<span class="gold-tag">${active.length} ACTIVE TICKETS</span>`)}
  <div class="kitchen-board">${["Placed","Preparing","Ready"].map(status=>{
    const list=active.filter(o=>o.status===status);
    return `<section class="kitchen-lane"><div class="lane-heading"><h2>${status}</h2><span>${list.length}</span></div>
      ${list.map(o=>`<article class="kitchen-ticket"><div class="ticket-top"><b>#${o.number}</b><small>${new Date(o.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small></div><div class="ticket-kind">${safe(o.type)} ${o.table?`· ${safe(o.table)}`:""}</div>
      ${(o.items||[]).map(i=>`<div class="ticket-dish"><b>${i.qty}×</b> ${safe(i.name)}</div>`).join("")}
      <button class="btn ${status==="Ready"?"btn-outline":"btn-gold"} ticket-button" data-status="${o.id}" data-next="${status==="Placed"?"Preparing":status==="Preparing"?"Ready":"Completed"}">${status==="Placed"?"Start preparation":status==="Preparing"?"Mark order ready":"Complete order"}</button></article>`).join("")||`<div class="lane-empty">No ${status.toLowerCase()} tickets</div>`}
    </section>`;
  }).join("")}</div>`;
}

function renderTables() {
  content.innerHTML=`${intro("FLOOR MANAGEMENT","Tables","Monitor seating and table availability.",`<span class="gold-tag">${state.tables.length} TABLES</span>`)}
  <div class="table-legend"><span>● Available</span><span>● Occupied</span></div>
  <div class="floor-plan">${state.tables.map(t=>`<article class="floor-table ${t.status.toLowerCase()}"><div class="table-graphic">▦</div><b>${t.name}</b><small>${t.seats} seats</small>${statusPill(t.status)}<button class="subtle-link" data-${t.status==="Occupied"?"free":"seat"}-table="${t.id}">${t.status==="Occupied"?"Mark available":"Mark occupied"}</button></article>`).join("")}</div>`;
}

function renderMenu() {
  content.innerHTML=`${intro("FOOD & BEVERAGE","Menu management","Manage the dishes, categories and prices on your menu.",`<button class="btn btn-gold" id="add-menu">＋ Add menu item</button>`)}
  <div class="list-toolbar"><span>${state.menu.length} menu items</span><span>Changes are saved in this browser</span></div>
  <div class="surface-card table-card"><div class="table-scroll"><table><thead><tr><th>DISH</th><th>CATEGORY</th><th>PRICE</th><th>AVAILABILITY</th><th>ACTION</th></tr></thead><tbody>
  ${state.menu.map(m=>`<tr><td><span class="dish-cell"><i>${m.emoji||"🍽️"}</i><b>${safe(m.name)}</b></span></td><td>${safe(m.category)}</td><td><b>${money(m.price)}</b></td><td>${statusPill(m.available?"Available":"Unavailable")}</td><td><button class="subtle-link" data-toggle-menu="${m.id}">${m.available?"Disable":"Enable"}</button></td></tr>`).join("")}
  </tbody></table></div></div>`;
}

function renderCustomers() {
  const customers=state.customers||[];
  content.innerHTML=`${intro("GUEST RELATIONSHIPS","Customers","A place for guest profiles and repeat-visit information.")}
  <div class="surface-card empty-block large-empty"><span>♙</span><b>${customers.length?`${customers.length} customer profiles`:"Customer profiles are not connected yet"}</b><small>We'll add secure customer capture when online ordering and database integration are built.</small><span class="gold-tag">NEXT INTEGRATION STAGE</span></div>`;
}
function renderInventory() {
  content.innerHTML=`${intro("STOCK CONTROL","Inventory","Prepare to track ingredients, suppliers and stock usage.")}
  <div class="inventory-preview">${[["🍚","Basmati rice","Ingredient tracking"],["🍗","Chicken","Recipe usage"],["🌶️","Spices & masala","Stock levels"],["🥤","Beverages","Supplier records"]].map(x=>`<article class="surface-card inventory-tile"><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small><em>Not configured</em></article>`).join("")}</div>
  <div class="demo-banner"><b>PLANNED MODULE</b><span>Inventory quantities and purchase records are not active yet. We'll build them with a proper database model rather than fake stock figures.</span></div>`;
}
function renderReports() {
  const total=state.orders.filter(o=>o.status!=="Cancelled").reduce((s,o)=>s+Number(o.total||0),0);
  const avg=state.orders.length?total/state.orders.length:0;
  content.innerHTML=`${intro("BUSINESS INSIGHTS","Reports","A basic summary of recorded demo orders.")}
  <div class="stats-grid">${stat("TOTAL ORDERS",state.orders.length,"All recorded orders","▣")}${stat("ORDER VALUE",money(total),"Excludes cancelled orders","↗")}${stat("AVERAGE ORDER",money(avg),"Across recorded orders","◷")}${stat("MENU ITEMS",state.menu.length,"Current menu setup","☰")}</div>
  <article class="surface-card report-card"><span class="section-kicker">ORDER BREAKDOWN</span><h2>Order status summary</h2>
  ${["Placed","Preparing","Ready","Completed","Cancelled"].map(s=>{const n=state.orders.filter(o=>o.status===s).length;const pct=state.orders.length?n/state.orders.length*100:0;return `<div class="report-row"><span>${s}</span><div><i style="width:${pct}%"></i></div><b>${n}</b></div>`;}).join("")}</article>`;
}
function renderSettings() {
  content.innerHTML=`${intro("WORKSPACE CONFIGURATION","Settings","Restaurant identity and technical connection status.")}
  <div class="settings-layout">
    <article class="surface-card settings-card"><span class="section-kicker">RESTAURANT PROFILE</span><h2>Jays Biryani</h2>
      <label class="field-label">RESTAURANT NAME<input class="input-field" value="Jays Biryani" disabled></label>
      <label class="field-label">CURRENCY<input class="input-field" value="NPR · Nepalese Rupee" disabled></label>
      <label class="field-label">TIME ZONE<input class="input-field" value="Asia/Kathmandu" disabled></label>
    </article>
    <article class="surface-card settings-card"><span class="section-kicker">DATABASE CONNECTION</span><h2>Supabase</h2>
      <div class="connection-detail"><i class="${supabase?"is-on":""}"></i><div><b>${supabase?"Client initialized":"Demo mode active"}</b><small>${supabase?"The browser client is configured. This does not yet confirm database reads or writes.":"Add your project URL and public anon/publishable key in src/config.js."}</small></div></div>
      <p class="security-copy">Never place a service-role or secret key in frontend code. Database access must be protected by authentication and Row Level Security.</p>
    </article>
  </div>
  <div class="demo-banner settings-banner"><b>LOCAL DEMO DATA</b><span>Resetting clears only this browser's demo data. It does not delete Supabase records.</span><button id="reset-demo" class="btn btn-danger">Reset demo data</button></div>`;
}

function addToCart(id) {
  const item=state.menu.find(m=>m.id===id);
  if(!item)return;
  const existing=cart.find(x=>x.id===id);
  if(existing)existing.qty++;
  else cart.push({...item,qty:1});
  renderPOS();
}
function placeOrder() {
  if(!cart.length)return;
  if(orderType==="Dine in"&&!selectedTable){toast("Please select a table first.");return;}
  const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);
  const id=crypto.randomUUID?crypto.randomUUID():String(Date.now());
  const order={
    id,number:1001+state.orders.length,type:orderType,
    table:orderType==="Dine in"?selectedTable:"",
    customer:document.querySelector("#customer-name")?.value||"",
    items:cart.map(({id,name,price,qty})=>({id,name,price,qty})),
    subtotal,tax:0,total:subtotal,status:"Placed",createdAt:new Date().toISOString()
  };
  state.orders.push(order);
  if(order.table){const table=state.tables.find(t=>t.name===order.table);if(table)table.status="Occupied";}
  save();cart=[];selectedTable="";go("Orders");toast(`Order #${order.number} created.`);
}
function updateOrder(id,next) {
  const order=state.orders.find(o=>o.id===id);
  if(!order)return;
  order.status=next;
  if(next==="Completed"&&order.table){
    const table=state.tables.find(t=>t.name===order.table);
    if(table)table.status="Available";
  }
  save();render();toast(`Order #${order.number} moved to ${next}.`);
}

document.addEventListener("click",e=>{
  const nav=e.target.closest("[data-page]");
  if(nav){cart=[];go(nav.dataset.page);return;}
  const goButton=e.target.closest("[data-go]");
  if(goButton){go(goButton.dataset.go);return;}
  const add=e.target.closest("[data-add]");
  if(add){addToCart(add.dataset.add);return;}
  const cat=e.target.closest("[data-category]");
  if(cat){categoryFilter=cat.dataset.category;renderPOS();return;}
  const type=e.target.closest("[data-type]");
  if(type){orderType=type.dataset.type;renderPOS();return;}
  const qty=e.target.closest("[data-qty]");
  if(qty){const item=cart.find(x=>x.id===qty.dataset.qty);if(item){item.qty+=Number(qty.dataset.delta);if(item.qty<=0)cart=cart.filter(x=>x.id!==item.id);}renderPOS();return;}
  const next=e.target.closest("[data-next]");
  if(next){updateOrder(next.dataset.status,next.dataset.next);return;}
  const free=e.target.closest("[data-free-table]");
  if(free){const t=state.tables.find(x=>x.id===Number(free.dataset.freeTable));if(t)t.status="Available";save();render();return;}
  const seat=e.target.closest("[data-seat-table]");
  if(seat){const t=state.tables.find(x=>x.id===Number(seat.dataset.seatTable));if(t)t.status="Occupied";save();render();return;}
  const toggle=e.target.closest("[data-toggle-menu]");
  if(toggle){const m=state.menu.find(x=>x.id===toggle.dataset.toggleMenu);if(m)m.available=!m.available;save();render();return;}
  if(e.target.id==="place-order")placeOrder();
  if(e.target.id==="clear-cart"){cart=[];renderPOS();}
  if(e.target.id==="add-menu"){
    const name=prompt("Dish name:");
    if(!name?.trim())return;
    const price=Number(prompt("Price in NPR:","250"));
    if(!Number.isFinite(price)||price<0){toast("Enter a valid price.");return;}
    const category=prompt("Category:","Signature Biryani")||"Other";
    state.menu.push({id:`jb${Date.now()}`,name:name.trim(),category,price,available:true,emoji:"🍽️",desc:""});
    save();render();toast("Menu item added.");
  }
  if(e.target.id==="reset-demo"&&confirm("Reset all local demo data in this browser? This will not affect Supabase.")){
    localStorage.removeItem(STORE_KEY);state=loadState();cart=[];render();toast("Local demo data reset.");
  }
});
document.addEventListener("change",e=>{
  if(e.target.id==="table-select")selectedTable=e.target.value;
});
document.addEventListener("input",e=>{
  if(e.target.id==="menu-search"){
    const position=e.target.selectionStart;
    searchTerm=e.target.value;renderPOS();
    const input=document.querySelector("#menu-search");
    input.focus();input.setSelectionRange(position,position);
  }
});

render();
