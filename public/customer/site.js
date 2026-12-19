const SUPABASE_URL="https://mjidhhyiurcyruwnwbmb.supabase.co";
const SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWRoaHlpdXJjeXJ1d253Ym1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTc5OTEsImV4cCI6MjExMzA5Mzk5MX0.jRnOhDhWq3yGUP3o8B052zk_7wJ7Q928xAghGLnlzq0";
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=value=>new Intl.NumberFormat("en-NP",{style:"currency",currency:"NPR",maximumFractionDigits:0}).format(Number(value||0));
const rpc=async(name,payload)=>{const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{method:"POST",headers:{"apikey":SUPABASE_ANON_KEY,"Authorization":"Bearer "+SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.message||result.details||"Request failed. Please try again.");return result;};
document.addEventListener("DOMContentLoaded",()=>{
 const toggle=document.querySelector(".menu-toggle");const nav=document.querySelector(".nav-links");
 if(toggle&&nav)toggle.addEventListener("click",()=>{const open=nav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));});
 const current=location.pathname.replace(/\/$/,"");
 document.querySelectorAll(".nav-links a").forEach(a=>{const path=new URL(a.href).pathname.replace(/\/$/,"");if(path===current)a.classList.add("active");});

 const grid=document.querySelector("#live-menu-grid");
 if(grid){
  const state=document.querySelector("#menu-state");const cart=new Map();let menuItems=[];
  const cartItems=document.querySelector("#cart-items"),cartCount=document.querySelector("#cart-count"),cartSubtotal=document.querySelector("#cart-subtotal");
  const renderCart=()=>{const entries=[...cart.values()];const count=entries.reduce((n,x)=>n+x.quantity,0);const total=entries.reduce((n,x)=>n+x.price*x.quantity,0);cartCount.textContent="("+count+")";cartSubtotal.textContent=money(total);if(!entries.length){cartItems.innerHTML='<p class="muted">Your cart is empty. Add a dish from the menu above.</p>';return;}cartItems.innerHTML=entries.map(x=>'<div class="cart-row"><div><strong>'+escapeHtml(x.name)+'</strong><small>'+money(x.price)+' each · '+money(x.price*x.quantity)+'</small></div><div class="cart-controls"><button type="button" data-cart-action="minus" data-id="'+x.id+'" aria-label="Decrease '+escapeHtml(x.name)+'">−</button><span>'+x.quantity+'</span><button type="button" data-cart-action="plus" data-id="'+x.id+'" aria-label="Increase '+escapeHtml(x.name)+'">+</button><button type="button" data-cart-action="remove" data-id="'+x.id+'">Remove</button></div></div>').join("");};
  const addItem=id=>{const item=menuItems.find(x=>x.id===id);if(!item)return;const existing=cart.get(id);if(existing){if(existing.quantity>=20)return;existing.quantity++;}else cart.set(id,{id:item.id,name:item.name,price:Number(item.price),quantity:1});renderCart();};
  grid.addEventListener("click",event=>{const button=event.target.closest("[data-add-item]");if(button)addItem(button.dataset.addItem);});
  if(cartItems)cartItems.addEventListener("click",event=>{const button=event.target.closest("[data-cart-action]");if(!button)return;const item=cart.get(button.dataset.id);if(!item)return;if(button.dataset.cartAction==="plus"&&item.quantity<20)item.quantity++;if(button.dataset.cartAction==="minus")item.quantity--;if(button.dataset.cartAction==="remove"||item.quantity<=0)cart.delete(button.dataset.id);renderCart();});
  const orderType=document.querySelector("#order-type"),addressWrap=document.querySelector("#delivery-address-wrap"),address=document.querySelector("#delivery-address");
  const syncAddress=()=>{const delivery=orderType?.value==="delivery";if(addressWrap)addressWrap.hidden=!delivery;if(address){address.required=delivery;if(!delivery)address.value="";}};
  orderType?.addEventListener("change",syncAddress);syncAddress();
  rpc("get_customer_menu",{}).then(items=>{
   menuItems=Array.isArray(items)?items:[];
   if(!menuItems.length){state.textContent="Our online menu is being updated. Please contact Jays Biryani for today's dishes, availability and prices.";return;}
   state.hidden=true;const groups=new Map();menuItems.forEach(item=>{const category=item.category_name||"Menu";if(!groups.has(category))groups.set(category,[]);groups.get(category).push(item);});
   grid.innerHTML=[...groups.entries()].map(([category,rows])=>'<section class="menu-category" style="grid-column:1/-1"><h3 class="menu-category-title">'+escapeHtml(category)+'</h3><div class="tiles">'+rows.map(item=>{const image=typeof item.image_url==="string"&&/^https?:\/\//i.test(item.image_url)?item.image_url:"https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85";return '<article class="tile"><img src="'+escapeHtml(image)+'" alt="'+escapeHtml(item.name)+'" loading="lazy"><div class="tile-body"><h3>'+escapeHtml(item.name)+'</h3><p>'+escapeHtml(item.description||"Ask our team for details.")+'</p><strong class="menu-price">'+money(item.price)+'</strong><button class="add-cart" type="button" data-add-item="'+item.id+'">ADD TO CART</button></div></article>';}).join("")+'</div></section>').join("");
  }).catch(()=>{state.textContent="We couldn't load the menu right now. Please contact us on WhatsApp for current selections and prices.";});
  const form=document.querySelector("#checkout-form");
  if(form)form.addEventListener("submit",async event=>{
   event.preventDefault();const message=document.querySelector("#checkout-message"),submit=document.querySelector("#place-order"),entries=[...cart.values()];
   if(!entries.length){message.textContent="Please add at least one menu item before checkout.";message.className="checkout-message error";return;}
   const data=new FormData(form);const payload={p_customer_name:String(data.get("customer_name")||"").trim(),p_customer_phone:String(data.get("customer_phone")||"").trim(),p_order_type:String(data.get("order_type")||"delivery"),p_delivery_address:String(data.get("delivery_address")||"").trim()||null,p_notes:String(data.get("notes")||"").trim()||null,p_items:entries.map(x=>({id:x.id,quantity:x.quantity}))};
   submit.disabled=true;submit.textContent="SENDING ORDER…";message.textContent="";message.className="checkout-message";
   try{const result=await rpc("submit_customer_order",payload);const trackingUrl="/customer/track/?order="+encodeURIComponent(result.order_number)+"&token="+encodeURIComponent(result.tracking_token);message.innerHTML='Order request received! Your order number is <strong>#'+escapeHtml(result.order_number)+'</strong>. Total: '+money(result.total_amount)+'. <a href="'+trackingUrl+'">Track your order</a>.';message.className="checkout-message success";cart.clear();renderCart();form.reset();syncAddress();}
   catch(error){message.textContent=error.message||"Something went wrong. Please contact the restaurant.";message.className="checkout-message error";}
   finally{submit.disabled=false;submit.textContent="PLACE ORDER REQUEST";}
  });
 }

 const trackingState=document.querySelector("#tracking-state"),trackingDetails=document.querySelector("#tracking-details");
 if(trackingState&&trackingDetails){
  const params=new URLSearchParams(location.search),order=params.get("order"),token=params.get("token");
  if(!order||!token||!/^\d+$/.test(order)||!/^[0-9a-f-]{36}$/i.test(token)){trackingState.textContent="This tracking link is incomplete. Please use the private link provided after placing your order.";}
  else rpc("get_customer_order_status",{p_order_number:Number(order),p_tracking_token:token}).then(data=>{
   if(!data||!data.order_number)throw new Error("Order not found. Check the private tracking link.");
   trackingState.hidden=true;trackingDetails.hidden=false;const labels={placed:"Order received",accepted:"Accepted by restaurant",preparing:"Being prepared",ready:"Ready",completed:"Completed",cancelled:"Cancelled"};
   trackingDetails.innerHTML='<div class="tracking-status"><span class="eyebrow">ORDER #'+escapeHtml(data.order_number)+'</span><h2>'+escapeHtml(labels[data.status]||data.status)+'</h2><p>'+escapeHtml(String(data.order_type||"").replace("_"," "))+'</p></div><h3 class="tracking-items-title">Order summary</h3><div class="tracking-items">'+(data.items||[]).map(item=>'<div class="tracking-item"><span>'+escapeHtml(item.name)+' × '+escapeHtml(item.quantity)+'</span><strong>'+money(item.line_total)+'</strong></div>').join("")+'</div><div class="tracking-total"><span>Total</span><strong>'+money(data.total_amount)+'</strong></div><p class="notice">For questions about this order, contact Jays Biryani at <a href="tel:+9779764304710">+977 9764304710</a>.</p>';
  }).catch(error=>{trackingState.textContent=error.message;});
 }
});