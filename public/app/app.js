import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const SUPABASE_URL="https://mjidhhyiurcyruwnwbmb.supabase.co";
const SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWRoaHlpdXJjeXJ1d253Ym1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTc5OTEsImV4cCI6MjExMzA5Mzk5MX0.jRnOhDhWq3yGUP3o8B052zk_7wJ7Q928xAghGLnlzq0";
const RESTAURANT_ID="a249f32b-9ad4-44ba-b1ca-2ad4c711ef0c";
const supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=selector=>document.querySelector(selector);
const money=value=>new Intl.NumberFormat("en-NP",{style:"currency",currency:"NPR",maximumFractionDigits:0}).format(Number(value||0));
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let menu=[],cart=[],category="All",search="",currentView="home",installPrompt=null;
try{cart=JSON.parse(localStorage.getItem("jays-app-cart-v1")||"[]");if(!Array.isArray(cart))cart=[];}catch{cart=[];}
let recentOrders=[];try{recentOrders=JSON.parse(localStorage.getItem("jays-app-orders-v1")||"[]");if(!Array.isArray(recentOrders))recentOrders=[];}catch{recentOrders=[];}

let currentUser=null,otpPhone="",otpSent=false;
function renderAccountButton(){$("#account-button").textContent=currentUser?"My account":"Sign in";}
function renderAccountPanel(){
 const host=$("#account-content");
 if(currentUser){
  host.innerHTML='<p class="account-help">Signed in with <b>'+escapeHtml(currentUser.phone||"your verified account")+'</b>.</p><form id="profile-form" class="account-form"><label>Your name<input name="full_name" required minlength="2" maxlength="120" value="'+escapeHtml(currentUser.user_metadata?.full_name||"")+'" placeholder="Your full name"></label><p class="account-error" id="account-error"></p><button class="primary-button full-button" type="submit">Save profile</button></form><button class="secondary-action full-button" id="signout-button" type="button">Sign out</button>';
 }else if(otpSent){
  host.innerHTML='<form id="otp-form" class="account-form"><label>Verification code sent to '+escapeHtml(otpPhone)+'<input name="token" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="8" placeholder="Enter SMS code"></label><p class="account-error" id="account-error"></p><button class="primary-button full-button" type="submit">Verify and sign in</button></form><button class="secondary-action full-button" id="change-phone" type="button">Change phone number</button>';
 }else{
  host.innerHTML='<form id="phone-form" class="account-form"><label>Mobile number<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required pattern="\\+[1-9][0-9]{7,14}" placeholder="+977 98XXXXXXXX"></label><p class="account-help">Enter your number with country code, for example +977. Standard SMS charges may apply.</p><p class="account-error" id="account-error"></p><button class="primary-button full-button" type="submit">Send verification code</button></form><p class="account-help">You can still browse the menu and order as a guest.</p>';
 }
}
async function openAccount(){renderAccountPanel();$("#account-modal").hidden=false;document.body.style.overflow="hidden";}
function closeAccount(){$("#account-modal").hidden=true;document.body.style.overflow="";}
async function loadAuthSession(){const {data,error}=await supabase.auth.getSession();if(error)console.warn("Auth session:",error.message);currentUser=data?.session?.user||null;renderAccountButton();}
supabase.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;renderAccountButton();if(!$("#account-modal").hidden)renderAccountPanel();});
$("#account-button").addEventListener("click",openAccount);
$("#account-content").addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.target,err=$("#account-error");
 if(form.id==="phone-form"){
  const phone=new FormData(form).get("phone").replace(/[\\s()-]/g,"");
  const submit=form.querySelector("button[type=submit]");submit.disabled=true;submit.textContent="Sending code…";
  const {error}=await supabase.auth.signInWithOtp({phone,options:{shouldCreateUser:true,channel:"sms"}});
  submit.disabled=false;submit.textContent="Send verification code";
  if(error){err.textContent=error.message+" If SMS login is not enabled, the Supabase phone provider and SMS service must be configured.";return;}
  otpPhone=phone;otpSent=true;renderAccountPanel();toast("Verification code sent.");
 }else if(form.id==="otp-form"){
  const token=String(new FormData(form).get("token")||"").trim();
  const submit=form.querySelector("button[type=submit]");submit.disabled=true;submit.textContent="Verifying…";
  const {data,error}=await supabase.auth.verifyOtp({phone:otpPhone,token,type:"sms"});
  submit.disabled=false;submit.textContent="Verify and sign in";
  if(error){err.textContent=error.message;return;}
  currentUser=data.user||data.session?.user||null;otpSent=false;renderAccountButton();renderAccountPanel();toast("Phone verified. You're signed in.");
 }else if(form.id==="profile-form"){
  const fullName=String(new FormData(form).get("full_name")||"").trim();
  const {error}=await supabase.from("customer_profiles").upsert({user_id:currentUser.id,full_name:fullName,phone:currentUser.phone},{onConflict:"user_id"});
  if(error){err.textContent="Couldn't save your profile: "+error.message;return;}
  await supabase.auth.updateUser({data:{full_name:fullName}});
  toast("Profile saved.");
 }
});
$("#account-content").addEventListener("click",async event=>{
 if(event.target.id==="change-phone"){otpSent=false;otpPhone="";renderAccountPanel();}
 if(event.target.id==="signout-button"){const {error}=await supabase.auth.signOut();if(error){$("#account-error").textContent=error.message;return;}currentUser=null;renderAccountButton();renderAccountPanel();toast("Signed out.");}
});
$("#close-account").addEventListener("click",closeAccount);
$("#account-modal").addEventListener("click",event=>{if(event.target.id==="account-modal")closeAccount();});
\nfunction persistCart(){localStorage.setItem("jays-app-cart-v1",JSON.stringify(cart));updateCartCount();}
function updateCartCount(){$("#cart-count").textContent=cart.reduce((sum,item)=>sum+item.quantity,0);}
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
function showView(name){currentView=name;document.querySelectorAll(".view").forEach(view=>view.classList.toggle("active",view.id==="view-"+name));document.querySelectorAll(".nav-button").forEach(button=>button.classList.toggle("active",button.dataset.view===name));if(name==="cart")renderCart();if(name==="orders"){renderOrders();refreshOrderStatuses();}window.scrollTo({top:0,behavior:"smooth"});}
function itemCard(item){return '<article class="food-card"><div class="food-photo">'+(item.image_url?'<img loading="lazy" src="'+escapeHtml(item.image_url)+'" alt="'+escapeHtml(item.name)+'">':'<div class="empty-photo">🍛</div>')+'</div><div class="food-copy"><small>'+escapeHtml(item.menu_categories?.name||"Jays Biryani")+'</small><h3>'+escapeHtml(item.name)+'</h3><p>'+escapeHtml(item.description||"Made for a delicious moment.")+'</p><div class="food-bottom"><strong>'+money(item.price)+'</strong><button class="add-button" data-add="'+item.id+'">＋ Add</button></div></div></article>';}
function renderMenu(){const visible=menu.filter(item=>(category==="All"||(item.menu_categories?.name||"Other")===category)&&(item.name+" "+(item.description||"")).toLowerCase().includes(search.toLowerCase()));$("#category-list").innerHTML=["All",...new Set(menu.map(item=>item.menu_categories?.name||"Other"))].map(name=>'<button class="category-chip '+(category===name?"active":"")+'" data-category="'+escapeHtml(name)+'">'+escapeHtml(name)+'</button>').join("");$("#menu-grid").innerHTML=visible.length?visible.map(itemCard).join(""):'<div class="empty-card"><h3>No dishes found</h3><p>Try another search or category.</p></div>';}
function renderFeatured(){const featured=menu.slice(0,3);$("#featured-items").innerHTML=featured.length?featured.map(itemCard).join(""):'<div class="loading-card">Our menu is being updated. Please check back soon.</div>';}
async function loadMenu(){const {data,error}=await supabase.from("menu_items").select("id,name,description,price,image_url,menu_categories(name)").eq("restaurant_id",RESTAURANT_ID).eq("is_available",true).eq("is_public",true).order("name");if(error){$("#menu-grid").innerHTML='<div class="empty-card"><h3>Menu unavailable</h3><p>Please try again shortly or call the restaurant.</p></div>';$("#featured-items").innerHTML='<div class="loading-card">Menu temporarily unavailable.</div>';console.error(error);return;}menu=data||[];const liveIds=new Set(menu.map(item=>item.id));const removed=cart.filter(item=>!liveIds.has(item.id));cart=cart.filter(item=>liveIds.has(item.id));cart=cart.map(item=>{const live=menu.find(row=>row.id===item.id);return {...item,name:live.name,price:Number(live.price)};});persistCart();if(removed.length)toast("Some unavailable dishes were removed from your basket.");renderMenu();renderFeatured();if(!menu.length){$("#menu-grid").innerHTML='<div class="empty-card"><h3>Menu coming online soon</h3><p>We are confirming dishes and prices before publishing them. Please check back soon.</p></div>';}}
function addItem(id){const item=menu.find(x=>x.id===id);if(!item)return;const found=cart.find(x=>x.id===id);if(found)found.quantity=Math.min(10,found.quantity+1);else cart.push({id:item.id,name:item.name,price:Number(item.price),quantity:1});persistCart();toast(item.name+" added to basket");if(currentView==="cart")renderCart();}
function changeQuantity(id,delta){const item=cart.find(x=>x.id===id);if(!item)return;item.quantity+=delta;if(item.quantity<=0)cart=cart.filter(x=>x.id!==id);if(item.quantity>10)item.quantity=10;persistCart();renderCart();}
function cartTotal(){return cart.reduce((sum,item)=>sum+item.price*item.quantity,0);}
function renderCart(){const host=$("#cart-content");if(!cart.length){host.innerHTML='<div class="empty-basket"><div class="basket-icon">♧</div><h3>Your basket is waiting</h3><p>Discover something delicious from the Jays menu.</p><button class="primary-button" data-go="menu">Explore menu →</button></div>';return;}host.innerHTML='<div class="cart-layout"><div class="cart-list">'+cart.map(item=>'<div class="cart-line"><div><b>'+escapeHtml(item.name)+'</b><small>'+money(item.price)+' each</small></div><div class="quantity"><button data-qty="'+item.id+'" data-delta="-1" aria-label="Remove one">−</button><b>'+item.quantity+'</b><button data-qty="'+item.id+'" data-delta="1" aria-label="Add one">＋</button></div><strong>'+money(item.price*item.quantity)+'</strong></div>').join("")+'</div><aside class="cart-summary"><h3>Order summary</h3><div class="summary-row"><span>Subtotal</span><b>'+money(cartTotal())+'</b></div><div class="summary-row"><span>Delivery</span><span>Confirmed by restaurant</span></div><div class="summary-row total"><span>Total before delivery</span><strong>'+money(cartTotal())+'</strong></div><button class="primary-button full-button" id="checkout-open">Continue to checkout →</button><p class="muted-note">Final availability and any delivery charge will be confirmed by the restaurant.</p><button class="text-button" id="clear-cart">Clear basket</button></aside></div>';}
function statusText(status){return ({placed:"Order received",accepted:"Confirmed",preparing:"Preparing",ready:"Ready",completed:"Completed",cancelled:"Cancelled"})[status]||"Status pending";}
function renderOrders(){const host=$("#orders-content");host.innerHTML=recentOrders.length?recentOrders.map(order=>'<article class="order-card"><div class="order-card-top"><div><h3>Order #'+escapeHtml(order.order_number)+'</h3><small>'+new Date(order.created_at).toLocaleString()+'</small></div><span class="order-status">'+escapeHtml(statusText(order.status||"placed"))+'</span></div><p>'+escapeHtml(order.order_type==="delivery"?"Delivery":"Pickup")+' · '+order.items+' item(s) · '+money(order.total)+'</p><p>'+(order.tracking_token?'Live status from Jays Biryani. Last updated: '+(order.updated_at?new Date(order.updated_at).toLocaleTimeString():"just now")+'.':'This receipt is saved on this device; live tracking is unavailable for this order.')+'</p></article>').join(""):'<div class="empty-basket"><div class="basket-icon">▤</div><h3>No orders yet</h3><p>Your order receipts will appear here on this device after checkout.</p><button class="primary-button" data-go="menu">Browse menu →</button></div>';}
async function refreshOrderStatuses(){const pending=recentOrders.filter(order=>order.tracking_token);if(!pending.length)return;let changed=false;for(const order of pending){const {data,error}=await supabase.functions.invoke("public-order-status",{body:{tracking_token:order.tracking_token}});if(!error&&data?.success&&data.order){order.status=data.order.status;order.updated_at=data.order.updated_at;changed=true;}}if(changed){localStorage.setItem("jays-app-orders-v1",JSON.stringify(recentOrders));if(currentView==="orders")renderOrders();}}
function openCheckout(){if(!cart.length)return;$("#form-message").textContent="";$("#checkout-summary").innerHTML='<span>'+cart.reduce((n,x)=>n+x.quantity,0)+' items</span><strong>'+money(cartTotal())+'</strong>';$("#checkout-form").reset();toggleAddress();$("#checkout-modal").hidden=false;document.body.style.overflow="hidden";}
function closeCheckout(){$("#checkout-modal").hidden=true;document.body.style.overflow="";}
function toggleAddress(){const delivery=$('input[name="order_type"]:checked').value==="delivery";$("#address-field").hidden=!delivery;$("#delivery-address").required=delivery;}
document.addEventListener("click",event=>{const go=event.target.closest("[data-go]");if(go){showView(go.dataset.go);return;}const nav=event.target.closest("[data-view]");if(nav){showView(nav.dataset.view);return;}const add=event.target.closest("[data-add]");if(add){addItem(add.dataset.add);return;}const qty=event.target.closest("[data-qty]");if(qty){changeQuantity(qty.dataset.qty,Number(qty.dataset.delta));return;}const filter=event.target.closest("[data-category]");if(filter){category=filter.dataset.category;renderMenu();return;}if(event.target.id==="checkout-open"){openCheckout();return;}if(event.target.id==="close-checkout"){closeCheckout();return;}if(event.target.id==="clear-cart"){cart=[];persistCart();renderCart();return;}});
$("#menu-search").addEventListener("input",event=>{search=event.target.value;renderMenu();});
$("#checkout-form").addEventListener("change",event=>{if(event.target.name==="order_type")toggleAddress();});
$("#checkout-form").addEventListener("submit",async event=>{event.preventDefault();if(!cart.length)return;const form=event.currentTarget,button=$("#place-order"),message=$("#form-message");button.disabled=true;button.textContent="Sending order…";message.textContent="";const data=new FormData(form);const {data:response,error}=await supabase.functions.invoke("create-public-order",{body:{customer_name:data.get("customer_name"),phone:data.get("phone"),email:data.get("email"),order_type:data.get("order_type"),delivery_address:data.get("delivery_address"),items:cart.map(item=>({menu_item_id:item.id,quantity:item.quantity}))}});button.disabled=false;button.innerHTML='Place order request <span>→</span>';if(error||!response?.success){message.textContent=response?.error||error?.message||"We couldn't place the order. Please try again.";return;}recentOrders.unshift({order_number:response.order_number,created_at:response.created_at,order_type:data.get("order_type"),items:cart.reduce((n,x)=>n+x.quantity,0),total:response.total,tracking_token:response.tracking_token||null});recentOrders=recentOrders.slice(0,10);localStorage.setItem("jays-app-orders-v1",JSON.stringify(recentOrders));cart=[];persistCart();closeCheckout();renderCart();toast("Order #"+response.order_number+" received. We'll contact you soon.");showView("orders");});
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("#install-button").hidden=false;});
$("#install-button").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#install-button").hidden=true;});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("App offline setup unavailable",error)));}
updateCartCount();renderCart();renderOrders();loadMenu();loadAuthSession();setInterval(()=>{if(currentView==="orders")refreshOrderStatuses();},20000);
