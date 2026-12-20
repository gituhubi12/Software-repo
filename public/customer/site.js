const SUPABASE_URL="https://mjidhhyiurcyruwnwbmb.supabase.co";
const SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWRoaHlpdXJjeXJ1d253Ym1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTc5OTEsImV4cCI6MjExMzA5Mzk5MX0.jRnOhDhWq3yGUP3o8B052zk_7wJ7Q928xAghGLnlzq0";
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=value=>new Intl.NumberFormat("en-NP",{style:"currency",currency:"NPR",maximumFractionDigits:0}).format(Number(value||0));
const rpc=async(name,payload)=>{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);try{const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{method:"POST",headers:{"apikey":SUPABASE_ANON_KEY,"Authorization":"Bearer "+SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});const raw=await response.text();let result;try{result=raw?JSON.parse(raw):null;}catch{throw new Error("The menu service returned an unreadable response. Please retry.");}if(!response.ok)throw new Error(result?.message||result?.details||"Menu request failed (HTTP "+response.status+").");return result;}catch(error){if(error.name==="AbortError")throw new Error("The menu request timed out. Check your connection and retry.");throw error;}finally{clearTimeout(timeout);}};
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
   const dishPhotos={
    "Butter Naan":"https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=85",
    "Cheese Naan":"https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=900&q=85",
    "Lachha Paroutha":"https://images.unsplash.com/photo-1600628422019-3f8a8e7b6f9f?auto=format&fit=crop&w=900&q=85",
    "Masala Kulcha":"https://images.unsplash.com/photo-1600628422019-3f8a8e7b6f9f?auto=format&fit=crop&w=900&q=85",
    "Plain Naan":"https://images.unsplash.com/photo-1613292443284-8d8d8f4f2b1a?auto=format&fit=crop&w=900&q=85",
    "Rumali Roti":"https://images.unsplash.com/photo-1600628422019-3f8a8e7b6f9f?auto=format&fit=crop&w=900&q=85",
    "Butter Chicken Masala":"https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=900&q=85",
    "Chicken Korma":"https://images.unsplash.com/photo-1631292784640-2b24be784d5d?auto=format&fit=crop&w=900&q=85",
    "Chicken Tikka Masala":"https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=85",
    "Daal Makhani":"https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=900&q=85",
    "Mushroom Korma":"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
    "Mutton Rogan Josh":"https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=85",
    "Saahi Paneer":"https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=85",
    "Chicken":"https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=900&q=85",
    "Fish":"https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=85",
    "Mutton":"https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=85",
    "Chicken Malai Tikka":"https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=900&q=85",
    "Chicken Seekh Kebab":"https://images.unsplash.com/photo-1628294895950-9805252327bc?auto=format&fit=crop&w=900&q=85",
    "Chicken Tandoori (Half)":"https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=900&q=85",
    "Malai Paneer Tikka":"https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=900&q=85",
    "Mutton Galouti Kebab":"https://images.unsplash.com/photo-1628294895950-9805252327bc?auto=format&fit=crop&w=900&q=85",
    "Mutton Seekh Kebab":"https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=900&q=85",
    "Tandoori Aalu":"https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=85",
    "Veg Galouti Kebab":"https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=900&q=85",
    "Green Salad":"https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85",
    "Khursani Ko Salan":"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
    "Raita":"https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=85",
    "Saffron rice":"https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=900&q=85",
    "Timur ko Aachar":"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
    "Mango Lassi":"https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=900&q=85",
    "Chocolate Lassi":"https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=85",
    "Banana Lassi":"https://images.unsplash.com/photo-1577805947697-89e18249d767?auto=format&fit=crop&w=900&q=85",
    "Coke (500ml)":"https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=900&q=85",
    "Fanta (500ml)":"https://images.unsplash.com/photo-1624517452488-04869289c4ca?auto=format&fit=crop&w=900&q=85",
    "Sprite (500ml)":"https://images.unsplash.com/photo-1625772299848-391b6aef1c13?auto=format&fit=crop&w=900&q=85",
    "Anguri Malai":"https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=85",
    "Gajar Ko Halwa":"https://images.unsplash.com/photo-1605197161470-5d6cc5a2a3e4?auto=format&fit=crop&w=900&q=85",
    "Kala Jamun":"https://images.unsplash.com/photo-1601303516534-0b6e4f7f7c3f?auto=format&fit=crop&w=900&q=85",
    "Chicken Nuggets (8 Pieces)":"https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=85",
    "French Fries":"https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=85",
    "House Chicken Pizza":"https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=85",
    "House Veg Pizza":"https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=85",
    "Mini Chicken Burger":"https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85",
    "Mini Veg Burger":"https://images.unsplash.com/photo-1520072959219-c595dc870360?auto=format&fit=crop&w=900&q=85"
   };

   const searchInput=document.querySelector("#menu-search");
   const clearSearch=document.querySelector("#menu-search-clear");
   const filterBar=document.querySelector("#menu-category-filters");
   const resultCount=document.querySelector("#menu-result-count");
   let activeCategory="all";
   const categories=[...groups.keys()];
   if(filterBar)filterBar.innerHTML='<button type="button" class="menu-filter active" data-category-filter="all" aria-pressed="true">All items</button>'+categories.map(category=>'<button type="button" class="menu-filter" data-category-filter="'+escapeHtml(category)+'" aria-pressed="false">'+escapeHtml(category)+'</button>').join("");
   const renderMenu=()=>{
    const term=(searchInput?.value||"").trim().toLocaleLowerCase();
    const filtered=[...groups.entries()].map(([category,rows])=>[category,rows.filter(item=>{
     const haystack=[item.name,item.description,category].join(" ").toLocaleLowerCase();
     return (activeCategory==="all"||category===activeCategory)&&(!term||haystack.includes(term));
    })]).filter(([,rows])=>rows.length);
    const count=filtered.reduce((total,[,rows])=>total+rows.length,0);
    if(resultCount)resultCount.textContent=count+" "+(count===1?"dish":"dishes")+" found";
    if(clearSearch)clearSearch.hidden=!term;
    grid.innerHTML=filtered.length?filtered.map(([category,rows])=>'<section class="menu-category" style="grid-column:1/-1"><h3 class="menu-category-title">'+escapeHtml(category)+'</h3><div class="tiles">'+rows.map(item=>{
     const image=dishPhotos[item.name]||(typeof item.image_url==="string"&&(()=>{try{const u=new URL(item.image_url);return u.protocol==="https:"||u.protocol==="http:";}catch{return false;}})()?item.image_url:"https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85");
     return '<article class="tile"><img src="'+escapeHtml(image)+'" alt="'+escapeHtml(item.name)+'" loading="lazy"><div class="tile-body"><h3>'+escapeHtml(item.name)+'</h3><p>'+escapeHtml(item.description||"Ask our team for details.")+'</p><strong class="menu-price">'+money(item.price)+'</strong><button class="add-cart" type="button" data-add-item="'+item.id+'">ADD TO CART</button></div></article>';
    }).join("")+'</div></section>').join(""):'<div class="menu-empty-state"><span>⌕</span><h3>No dishes found</h3><p>Try another food name or choose a different category.</p><button type="button" class="menu-filter menu-reset">Show all dishes</button></div>';
   };
   filterBar?.addEventListener("click",event=>{
    const button=event.target.closest("[data-category-filter]");if(!button)return;
    activeCategory=button.dataset.categoryFilter;
    filterBar.querySelectorAll("[data-category-filter]").forEach(chip=>{const selected=chip===button;chip.classList.toggle("active",selected);chip.setAttribute("aria-pressed",String(selected));});
    renderMenu();
   });
   searchInput?.addEventListener("input",renderMenu);
   clearSearch?.addEventListener("click",()=>{searchInput.value="";renderMenu();searchInput.focus();});
   grid.addEventListener("click",event=>{if(event.target.closest(".menu-reset")){activeCategory="all";if(searchInput)searchInput.value="";filterBar?.querySelectorAll("[data-category-filter]").forEach(chip=>{const selected=chip.dataset.categoryFilter==="all";chip.classList.toggle("active",selected);chip.setAttribute("aria-pressed",String(selected));});renderMenu();}});
   renderMenu();
  }).catch(error=>{state.hidden=false;state.textContent="We couldn't load the menu: "+(error.message||"Please check your connection.")+" ";const retry=document.createElement("button");retry.type="button";retry.className="add-cart";retry.textContent="RETRY MENU";retry.addEventListener("click",()=>location.reload());state.appendChild(retry);});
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
/* Keep private order tracking fresh without exposing order details publicly. */
document.addEventListener("DOMContentLoaded",()=>{
 const state=document.querySelector("#tracking-state"),details=document.querySelector("#tracking-details");
 if(!state||!details)return;
 const params=new URLSearchParams(location.search),order=params.get("order"),token=params.get("token");
 if(!order||!token||!/^\\d+$/.test(order)||!/^[0-9a-f-]{36}$/i.test(token))return;
 let refreshing=false;
 const refresh=async()=>{
  if(refreshing)return;refreshing=true;
  try{
   const data=await rpc("get_customer_order_status",{p_order_number:Number(order),p_tracking_token:token});
   if(!data||!data.order_number)throw new Error("Order not found. Check your private tracking link.");
   const labels={placed:"Order received",accepted:"Accepted by restaurant",preparing:"Being prepared",ready:"Ready",completed:"Completed",cancelled:"Cancelled"};
   let status=details.querySelector(".tracking-status h2");
   if(!status){status=document.createElement("h2");status.textContent=labels[data.status]||data.status;details.appendChild(status);}
   else status.textContent=labels[data.status]||data.status;
   let stamp=details.querySelector(".tracking-last-updated");
   if(!stamp){stamp=document.createElement("p");stamp.className="tracking-last-updated muted";details.appendChild(stamp);}
   stamp.textContent="Status checked just now. This page refreshes automatically every 30 seconds.";
   state.hidden=true;details.hidden=false;
  }catch(error){if(!details.hidden){let note=details.querySelector(".tracking-refresh-error");if(!note){note=document.createElement("p");note.className="notice tracking-refresh-error";details.appendChild(note);}note.textContent="Could not refresh status: "+(error.message||"Please retry.");}}
  finally{refreshing=false;}
 };
 window.setInterval(refresh,30000);
});
