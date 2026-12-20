import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const allowedOrigins = new Set(["https://software-repo.vercel.app","https://software-repo-gax2-bjgdv4b73-jays-plan.vercel.app"]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://software-repo.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin"
});
const json = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed." }, 403, origin);
  try {
    const body = await req.json();
    const name = String(body.customer_name ?? "").trim().slice(0,120);
    const phone = String(body.phone ?? "").trim().slice(0,20);
    const email = String(body.email ?? "").trim().slice(0,160);
    const orderType = body.order_type === "delivery" ? "delivery" : body.order_type === "takeaway" ? "takeaway" : "";
    const address = String(body.delivery_address ?? "").trim().slice(0,300);
    const items = Array.isArray(body.items) ? body.items : [];
    if (name.length < 2 || !/^\+?[0-9 ()-]{7,20}$/.test(phone)) return json({error:"Please enter a valid name and phone number."},400,origin);
    if (!orderType) return json({error:"Choose delivery or pickup."},400,origin);
    if (orderType==="delivery" && address.length<5) return json({error:"Please enter your delivery address."},400,origin);
    if (!items.length || items.length>20) return json({error:"Your cart is empty or too large."},400,origin);
    const quantities = new Map<string,number>();
    for (const item of items) {
      const id=String(item.menu_item_id??""), quantity=Number(item.quantity);
      if (!/^[0-9a-f-]{36}$/i.test(id)||!Number.isInteger(quantity)||quantity<1||quantity>10) return json({error:"One or more cart items are invalid."},400,origin);
      quantities.set(id,(quantities.get(id)??0)+quantity);
    }
    if ([...quantities.values()].some(q=>q>10)) return json({error:"Maximum quantity per dish is 10."},400,origin);
    const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key)return json({error:"Ordering is temporarily unavailable."},503,origin);
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const restaurantId="a249f32b-9ad4-44ba-b1ca-2ad4c711ef0c", ids=[...quantities.keys()];
    const {data:menu,error:menuError}=await db.from("menu_items").select("id,name,price")
      .eq("restaurant_id",restaurantId).eq("is_available",true).eq("is_public",true).in("id",ids);
    if(menuError||!menu||menu.length!==ids.length)return json({error:"Some dishes are not published or available. Refresh the menu and try again."},409,origin);
    const byId=new Map(menu.map(item=>[item.id,item]));
    const lines=ids.map(id=>{const item=byId.get(id)!,quantity=quantities.get(id)!,price=Number(item.price);return {menu_item_id:id,item_name_snapshot:item.name,unit_price:price,quantity,line_total:price*quantity};});
    const subtotal=lines.reduce((sum,item)=>sum+item.line_total,0);
    const {data:customer,error:customerError}=await db.from("customers").insert({restaurant_id:restaurantId,full_name:name,phone,email:email||null}).select("id").single();
    if(customerError||!customer)return json({error:"Could not save customer details. Please try again."},500,origin);
    const trackingToken=crypto.randomUUID();
    const {data:order,error:orderError}=await db.from("orders").insert({
      restaurant_id:restaurantId,order_type:orderType,customer_id:customer.id,status:"placed",payment_status:"unpaid",
      subtotal,tax_amount:0,discount_amount:0,total_amount:subtotal,
      delivery_address:orderType==="delivery"?address:null,public_tracking_token:trackingToken,
      notes:"Placed through Jays Biryani customer website"
    }).select("id,order_number,created_at").single();
    if(orderError||!order){await db.from("customers").delete().eq("id",customer.id);return json({error:"Could not create your order. Please try again."},500,origin);}
    const {error:itemError}=await db.from("order_items").insert(lines.map(item=>({...item,order_id:order.id})));
    if(itemError){await db.from("orders").delete().eq("id",order.id);await db.from("customers").delete().eq("id",customer.id);return json({error:"Could not save the order items. Please try again."},500,origin);}
    return json({success:true,order_number:order.order_number,created_at:order.created_at,tracking_token:trackingToken,total:subtotal,message:"Your order has been received. The restaurant will contact you to confirm it."},201,origin);
  } catch { return json({error:"Something went wrong. Please check your details and try again."},400,origin); }
});