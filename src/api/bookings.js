const { neon } = require("@neondatabase/serverless");
const crypto = require("node:crypto");
const allowedServices = new Set(["Braids & twists","Cornrows & weaving","Natural hair styling","Custom wig making","Wig revamp & styling","Occasion styling","Not sure yet / consultation"]);
const allowedStatuses = new Set(["new","contacted","confirmed","completed","cancelled"]);
function authorised(req) {
  const expected=process.env.ADMIN_PASSWORD||"", supplied=req.headers["x-admin-password"]||"";
  if(!expected||typeof supplied!=="string")return false;
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS"){res.setHeader("Allow","GET, POST, PATCH, OPTIONS");return res.status(204).end();}
  if(!process.env.DATABASE_URL)return res.status(503).json({error:"Booking service is temporarily unavailable."});
  const sql=neon(process.env.DATABASE_URL);
  try{
    if(req.method==="POST"){
      const body=req.body||{};
      if(typeof body.website==="string"&&body.website.trim())return res.status(201).json({ok:true});
      const name=String(body.name||"").trim().slice(0,100),phone=String(body.phone||"").trim().slice(0,32);
      const service=String(body.service||"").trim(),date=String(body.date||"").trim();
      const time=String(body.time||"").trim().slice(0,60),notes=String(body.notes||"").trim().slice(0,1500);
      if(name.length<2)return res.status(400).json({error:"Please enter your name."});
      if(!/^[+0-9 ().-]{7,32}$/.test(phone)||phone.replace(/[^0-9]/g,"").length<7)return res.status(400).json({error:"Please enter a valid phone number."});
      if(!allowedServices.has(service))return res.status(400).json({error:"Please choose a valid service."});
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))return res.status(400).json({error:"Please choose a valid preferred date."});
      await sql`INSERT INTO appointment_enquiries (customer_name,phone,service,preferred_date,preferred_time,notes,source) VALUES (${name},${phone},${service},${date||null},${time||null},${notes||null},'website')`;
      return res.status(201).json({ok:true});
    }
    if(!authorised(req))return res.status(401).json({error:"Unauthorised."});
    if(req.method==="GET"){
      const bookings=await sql`SELECT id,customer_name,phone,service,preferred_date,preferred_time,notes,status,source,created_at FROM appointment_enquiries ORDER BY created_at DESC LIMIT 100`;
      return res.status(200).json({bookings});
    }
    if(req.method==="PATCH"){
      const body=req.body||{},id=String(body.id||"").trim(),status=String(body.status||"").trim();
      if(!/^[0-9a-f-]{36}$/i.test(id)||!allowedStatuses.has(status))return res.status(400).json({error:"Invalid booking update."});
      const rows=await sql`UPDATE appointment_enquiries SET status=${status} WHERE id=${id}::uuid RETURNING id,status`;
      if(!rows.length)return res.status(404).json({error:"Booking not found."});
      return res.status(200).json({booking:rows[0]});
    }
    res.setHeader("Allow","GET, POST, PATCH, OPTIONS");
    return res.status(405).json({error:"Method not allowed."});
  }catch(error){console.error("Booking API error:",error);return res.status(500).json({error:"We could not process that request. Please try again."});}
};
