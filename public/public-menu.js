import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const supabase = createClient("https://mjidhhyiurcyruwnwbmb.supabase.co", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWRoaHlpdXJjeXJ1d253Ym1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTc5OTEsImV4cCI6MjExMzA5Mzk5MX0.jRnOhDhWq3yGUP3o8B052zk_7wJ7Q928xAghGLnlzq0");
const RESTAURANT_ID = "a249f32b-9ad4-44ba-b1ca-2ad4c711ef0c";
const money = value => new Intl.NumberFormat("en-NP",{style:"currency",currency:"NPR",maximumFractionDigits:0}).format(Number(value||0));
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let menu = [];
let cart = [];
let category = "All";
let search = "";

const grid = document.querySelector("#live-menu-grid");
const categories = document.querySelector("#live-menu-categories");
const status = document.querySelector("#menu-status");
const cartBox = document.querySelector("#order-cart");
const modal = document.querySelector("#checkout-modal");
const form = document.querySelector("#checkout-form");
const result = document.querySelector("#checkout-result");

function renderMenu(){
  const visible = menu.filter(item =>
    (category==="All" || (item.menu_categories?.name||"Other")===category) &&
    (item.name+" "+(item.description||"")).toLowerCase().includes(search.toLowerCase())
  );
  categories.innerHTML = ["All",...new Set(menu.map(x=>x.menu_categories?.name||"Other"))]
    .map(name=>'<button type="button" class="order-filter '+(category===name?"active":"")+'" data-category="'+escapeHtml(name)+'">'+escapeHtml(name)+'</button>').join("");
  grid.innerHTML = visible.length ? visible.map(item=>`
    <article class="order-food-card">
      <div class="order-food-photo">${item.image_url?'<img loading="lazy" src="'+escapeHtml(item.image_url)+'" alt="'+escapeHtml(item.name)+'">':'<span>🍛</span>'}</div>
      <div class="order-food-copy">
        <small>${escapeHtml(item.menu_categories?.name||"Jays Biryani")}</small>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description||"Prepared fresh by Jays Biryani.")}</p>
        <div class="order-food-bottom"><strong>${money(item.price)}</strong><button type="button" class="order-add" data-add="${item.id}">＋ Add</button></div>
      </div>
    </article>`).join("") : '<div class="order-empty">No published dishes match this search.</div>';
  renderCart();
}

function renderCart(){
  const count = cart.reduce((sum,item)=>sum+item.quantity,0);
  const total = cart.reduce((sum,item)=>sum+item.price*item.quantity,0);
  cartBox.innerHTML = `
    <div class="order-cart-head"><div><small>YOUR SELECTION</small><h2>Your order <span>${count}</span></h2></div><button type="button" id="cart-clear" class="cart-clear">Clear</button></div>
    <div class="order-cart-lines">${cart.length?cart.map(item=>`
      <div class="order-cart-line"><div><b>${escapeHtml(item.name)}</b><small>${money(item.price)} each</small></div>
      <div class="order-qty"><button type="button" data-qty="${item.id}" data-change="-1" aria-label="Remove one">−</button><b>${item.quantity}</b><button type="button" data-qty="${item.id}" data-change="1" aria-label="Add one">＋</button></div>
      <strong>${money(item.price*item.quantity)}</strong></div>`).join(""):'<p class="cart-empty">Your cart is empty. Add a dish to begin.</p>'}</div>
    <div class="order-cart-total"><span>Subtotal</span><b>${money(total)}</b></div>
    <small class="order-disclaimer">Delivery charges, if applicable, will be confirmed by the restaurant.</small>
    <button type="button" class="order-checkout" id="open-checkout" ${cart.length?"":"disabled"}>Continue to checkout</button>`;
}

async function loadMenu(){
  status.textContent = "Loading the latest published menu…";
  const {data,error} = await supabase.from("menu_items")
    .select("id,name,description,price,image_url,menu_categories(name)")
    .eq("restaurant_id",RESTAURANT_ID).eq("is_available",true).eq("is_public",true).order("name");
  if(error){
    status.textContent = "The menu is temporarily unavailable. Please contact the restaurant.";
    grid.innerHTML = '<div class="order-empty">Please try again shortly.</div>';
    console.error(error);
    return;
  }
  menu = data || [];
  if(!menu.length){
    status.innerHTML = 'Our online menu is being carefully updated. Please check back soon or <a href="/contact/">contact Jays Biryani</a>.';
    categories.innerHTML = "";
    grid.innerHTML = '<div class="order-empty"><span>🍛</span><h3>Menu coming online soon</h3><p>We are confirming dishes and prices before taking online orders.</p></div>';
    renderCart();
    return;
  }
  status.textContent = "Live menu · prices and availability are checked again when you place an order.";
  renderMenu();
}

function openCheckout(){
  if(!cart.length)return;
  result.textContent="";
  form.reset();
  document.querySelector("#delivery-address-wrap").hidden=true;
  modal.hidden=false;
  document.body.classList.add("checkout-open");
}
function closeCheckout(){
  modal.hidden=true;
  document.body.classList.remove("checkout-open");
}

document.addEventListener("click",async event=>{
  const add=event.target.closest("[data-add]");
  if(add){
    const item=menu.find(x=>x.id===add.dataset.add);
    if(item){
      const current=cart.find(x=>x.id===item.id);
      if(current)current.quantity++;
      else cart.push({id:item.id,name:item.name,price:Number(item.price),quantity:1});
      renderCart();
    }
    return;
  }
  const qty=event.target.closest("[data-qty]");
  if(qty){
    const item=cart.find(x=>x.id===qty.dataset.qty);
    if(item){item.quantity+=Number(qty.dataset.change);if(item.quantity<=0)cart=cart.filter(x=>x.id!==item.id);}
    renderCart();return;
  }
  const filter=event.target.closest("[data-category]");
  if(filter){category=filter.dataset.category;renderMenu();return;}
  if(event.target.id==="cart-clear"){cart=[];renderCart();return;}
  if(event.target.id==="open-checkout"){openCheckout();return;}
  if(event.target.closest("[data-close-checkout]")){closeCheckout();return;}
});

document.querySelector("#menu-search")?.addEventListener("input",event=>{search=event.target.value;renderMenu();});
document.querySelector("#order-type")?.addEventListener("change",event=>{
  document.querySelector("#delivery-address-wrap").hidden=event.target.value!=="delivery";
  document.querySelector("#delivery-address").required=event.target.value==="delivery";
});

form?.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!cart.length)return;
  const submit=form.querySelector('button[type="submit"]');
  submit.disabled=true;submit.textContent="Placing order…";result.textContent="";
  const data=new FormData(form);
  const {data:response,error}=await supabase.functions.invoke("create-public-order",{
    body:{
      customer_name:data.get("customer_name"),
      phone:data.get("phone"),
      email:data.get("email"),
      order_type:data.get("order_type"),
      delivery_address:data.get("delivery_address"),
      items:cart.map(item=>({menu_item_id:item.id,quantity:item.quantity}))
    }
  });
  submit.disabled=false;submit.textContent="Confirm order";
  if(error||!response?.success){
    result.textContent=response?.error||error?.message||"We couldn't place your order. Please try again.";
    return;
  }
  result.innerHTML='<strong>Order #'+escapeHtml(response.order_number)+' received.</strong><br>'+escapeHtml(response.message)+'<br>Total: '+money(response.total);
  cart=[];
  renderCart();
  form.querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=true);
  const done=document.createElement("button");
  done.type="button";done.className="order-checkout";done.textContent="Done";
  done.addEventListener("click",()=>{form.querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=false);closeCheckout();});
  form.appendChild(done);
});

loadMenu();