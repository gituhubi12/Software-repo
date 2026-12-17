import "./style.css";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const navItems = [
  ["Overview", "⌂"], ["POS", "▣"], ["Orders", "☷"], ["Kitchen", "♨"],
  ["Tables", "▦"], ["Menu", "☰"], ["Customers", "♙"],
  ["Inventory", "▤"], ["Reports", "▥"], ["Settings", "⚙"]
];

const app = document.querySelector("#app");
app.innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><div class="brand-mark">R</div><div><b>RestaurantOS</b><small>MANAGEMENT SUITE</small></div></div>
      <div class="restaurant-switch"><span class="dot"></span><span>My Restaurant</span><span class="chevron">⌄</span></div>
      <p class="nav-label">WORKSPACE</p>
      <nav>${navItems.map(([name, icon], i) => `<button class="nav-item ${i===0?"active":""}" data-page="${name}"><span>${icon}</span>${name}</button>`).join("")}</nav>
      <div class="sidebar-bottom"><div class="avatar">A</div><div><b>Admin account</b><small>Workspace owner</small></div></div>
    </aside>
    <main class="main">
      <header class="topbar"><div><span class="eyebrow">WORKSPACE / <span id="crumb">OVERVIEW</span></span><h1 id="page-title">Overview</h1></div><div class="top-actions"><span class="status"><i></i> System ready</span><button class="user-button">A&nbsp; Admin&nbsp;⌄</button></div></header>
      <section id="content">
        <div class="welcome"><div><h2>Good evening 👋</h2><p>Here’s what’s happening at your restaurant today.</p></div><span class="date-pill" id="today"></span></div>
        <div class="metrics">
          <article class="metric"><span>Today's sales</span><strong>Rs. 0.00</strong><small class="muted">No sales recorded yet</small></article>
          <article class="metric"><span>Orders today</span><strong>0</strong><small class="muted">Orders will appear here</small></article>
          <article class="metric"><span>Available tables</span><strong>12</strong><small class="positive">Ready for service</small></article>
          <article class="metric"><span>Pending orders</span><strong>0</strong><small class="muted">Kitchen queue is clear</small></article>
        </div>
        <div class="panels">
          <article class="panel"><div class="panel-heading"><div><h3>Sales overview</h3><p>Daily performance</p></div><span class="tag">Today</span></div><div class="empty-chart"><div class="chart-icon">▥</div><b>No sales data yet</b><span>Sales activity will appear here when you start taking orders.</span></div></article>
          <article class="panel"><div class="panel-heading"><div><h3>Quick actions</h3><p>Common restaurant tasks</p></div></div><div class="quick-actions"><button data-page="POS"><span>＋</span><div><b>New order</b><small>Start a customer order</small></div><i>→</i></button><button data-page="Tables"><span>▦</span><div><b>Manage tables</b><small>View table availability</small></div><i>→</i></button><button data-page="Menu"><span>☰</span><div><b>Update menu</b><small>Manage food and drinks</small></div><i>→</i></button></div></article>
        </div>
        <div class="notice"><span>ⓘ</span><div><b>Starter project</b><p>This is the first working interface. Connect Supabase and build each module before using it with real restaurant operations.</p></div></div>
      </section>
      <footer>RestaurantOS <span>•</span> Starter workspace</footer>
    </main>
  </div>`;

document.querySelector("#today").textContent = new Intl.DateTimeFormat("en", { weekday:"short", month:"short", day:"numeric", year:"numeric" }).format(new Date());

function showPage(page) {
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  document.querySelector("#page-title").textContent = page;
  document.querySelector("#crumb").textContent = page.toUpperCase();
  const content = document.querySelector("#content");
  if (page === "Overview") return location.reload();
  content.innerHTML = `<div class="module-placeholder"><div class="module-icon">▣</div><h2>${page}</h2><p>The ${page.toLowerCase()} workspace is ready for the next development stage.</p><span>Module UI and Supabase data operations will be added next.</span><button id="back-home">Back to overview</button></div>`;
  document.querySelector("#back-home").addEventListener("click", () => showPage("Overview"));
}
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));

if (supabase) console.info("Supabase client configured.");
else console.info("Supabase not configured yet. Add URL and anon key in src/config.js.");
