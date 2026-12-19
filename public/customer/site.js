const SUPABASE_URL="https://mjidhhyiurcyruwnwbmb.supabase.co";const SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWRoaHlpdXJjeXJ1d253Ym1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTc5OTEsImV4cCI6MjExMzA5Mzk5MX0.jRnOhDhWq3yGUP3o8B052zk_7wJ7Q928xAghGLnlzq0";
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
document.addEventListener("DOMContentLoaded",()=>{
 const toggle=document.querySelector(".menu-toggle");const nav=document.querySelector(".nav-links");
 if(toggle&&nav)toggle.addEventListener("click",()=>{const open=nav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));});
 const current=location.pathname.replace(/\/$/,"");
 document.querySelectorAll(".nav-links a").forEach(a=>{const path=new URL(a.href).pathname.replace(/\/$/,"");if(path===current)a.classList.add("active");});
 const grid=document.querySelector("#live-menu-grid");const state=document.querySelector("#menu-state");
 if(!grid||!state)return;
 fetch(SUPABASE_URL+"/rest/v1/rpc/get_customer_menu",{method:"POST",headers:{"apikey":SUPABASE_ANON_KEY,"Authorization":"Bearer "+SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:"{}"})
 .then(async response=>{if(!response.ok)throw new Error("Menu request failed");return response.json();})
 .then(items=>{
   if(!Array.isArray(items)||items.length===0){state.textContent="Our online menu is being updated. Please contact Jays Biryani for today's dishes, availability and prices.";return;}
   const groups=new Map();items.forEach(item=>{const name=item.category_name||"Menu";if(!groups.has(name))groups.set(name,[]);groups.get(name).push(item);});
   state.hidden=true;
   grid.innerHTML=[...groups.entries()].map(([category,rows])=>'<section class="menu-category" style="grid-column:1/-1"><h3 class="menu-category-title">'+escapeHtml(category)+'</h3><div class="tiles">'+rows.map(item=>{
    const image=typeof item.image_url==="string"&&/^https?:\/\//i.test(item.image_url)?item.image_url:"https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85";
    const price=new Intl.NumberFormat("en-NP",{style:"currency",currency:"NPR",maximumFractionDigits:0}).format(Number(item.price||0));
    const message=encodeURIComponent("Hello Jays Biryani, I would like to enquire about "+item.name+".");
    return '<article class="tile"><img src="'+escapeHtml(image)+'" alt="'+escapeHtml(item.name)+'" loading="lazy"><div class="tile-body"><h3>'+escapeHtml(item.name)+'</h3><p>'+escapeHtml(item.description||"Ask our team for details.")+'</p><strong class="menu-price">'+price+'</strong><p><a href="https://wa.me/9779764304710?text='+message+'">ENQUIRE ABOUT THIS ITEM →</a></p></div></article>';
   }).join("")+'</div></section>').join("");
 }).catch(()=>{state.textContent="We couldn't load the menu right now. Please contact us on WhatsApp for current selections and prices.";});
});