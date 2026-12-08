"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function adminDb(){
 const db=await createClient(); if(!db) throw new Error("إعدادات Supabase غير مكتملة.");
 const {data:{user}}=await db.auth.getUser(); if(!user) redirect("/admin/login");
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profile?.role!=="admin") throw new Error("غير مصرح لك.");
 return db;
}
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
const n=(f:FormData,k:string)=>Number(v(f,k)||0);
const nullable=(x:string)=>x||null;
const refresh=()=>{for(const p of ["/","/en","/admin","/admin/content"])revalidatePath(p);};
export async function saveContent(form:FormData){
 const db=await adminDb(), section=v(form,"section"), id=v(form,"id");
 if(section==="experience"){
  const orgAr=v(form,"organization_ar"), orgEn=v(form,"organization_en");
  const posAr=v(form,"position_ar"), posEn=v(form,"position_en");
  if(!orgAr||!orgEn||!posAr||!posEn)throw new Error("جهة العمل والمسمى الوظيفي مطلوبان باللغتين.");
  const values={start_date:nullable(v(form,"start_date")),end_date:form.get("is_current")==="on"?null:nullable(v(form,"end_date")),is_current:form.get("is_current")==="on",sort_order:n(form,"sort_order")};
  let eid=id;
  if(eid){const {error}=await db.from("experiences").update(values).eq("id",eid);if(error)throw new Error(error.message);}
  else{const {data,error}=await db.from("experiences").insert(values).select("id").single();if(error||!data)throw new Error(error?.message||"تعذر الحفظ.");eid=data.id;}
  for(const locale of ["ar","en"]){const suf=locale==="ar"?"_ar":"_en";const {error}=await db.from("experience_translations").upsert({experience_id:eid,locale,organization:locale==="ar"?orgAr:orgEn,position:locale==="ar"?posAr:posEn,description:nullable(v(form,"description"+suf))},{onConflict:"experience_id,locale"});if(error)throw new Error(error.message);}
 }else if(section==="education"){
  const row={institution_ar:v(form,"institution_ar"),institution_en:v(form,"institution_en"),qualification_ar:v(form,"qualification_ar"),qualification_en:v(form,"qualification_en"),start_date:nullable(v(form,"start_date")),end_date:nullable(v(form,"end_date")),description:nullable(v(form,"description")),sort_order:n(form,"sort_order")};
  if(!row.institution_ar||!row.qualification_ar)throw new Error("اسم المؤسسة والمؤهل بالعربية مطلوبان.");
  const q=id?db.from("education").update(row).eq("id",id):db.from("education").insert(row);const {error}=await q;if(error)throw new Error(error.message);
 }else if(section==="skill"){
  const proficiency=v(form,"proficiency")===""?null:n(form,"proficiency");
  const row={name_ar:v(form,"name_ar"),name_en:v(form,"name_en"),category:nullable(v(form,"category")),proficiency,sort_order:n(form,"sort_order"),is_active:form.get("is_active")==="on"};
  if(!row.name_ar||!row.name_en)throw new Error("اسم المهارة مطلوب باللغتين.");
  if(proficiency!==null&&(!Number.isInteger(proficiency)||proficiency<0||proficiency>100))throw new Error("مستوى المهارة يجب أن يكون رقمًا صحيحًا بين 0 و100.");
  const q=id?db.from("skills").update(row).eq("id",id):db.from("skills").insert(row);const {error}=await q;if(error)throw new Error(error.message);
 }else if(section==="certificate"){
  const row={title_ar:v(form,"title_ar"),title_en:nullable(v(form,"title_en")),issuer:nullable(v(form,"issuer")),issue_date:nullable(v(form,"issue_date")),credential_url:nullable(v(form,"credential_url")),file_path:nullable(v(form,"file_path")),sort_order:n(form,"sort_order")};
  if(!row.title_ar)throw new Error("عنوان الشهادة بالعربية مطلوب.");
  const q=id?db.from("certificates").update(row).eq("id",id):db.from("certificates").insert(row);const {error}=await q;if(error)throw new Error(error.message);
 }else if(section==="social"){
  const row={platform:v(form,"platform"),url:v(form,"url"),label:nullable(v(form,"label")),sort_order:n(form,"sort_order"),is_active:form.get("is_active")==="on"};
  if(!row.platform||!row.url)throw new Error("المنصة والرابط مطلوبان.");
  try{const parsed=new URL(row.url);if(!["http:","https:"].includes(parsed.protocol))throw new Error();}catch{throw new Error("رابط التواصل غير صالح.");}
  const q=id?db.from("social_links").update(row).eq("id",id):db.from("social_links").insert(row);const {error}=await q;if(error)throw new Error(error.message);
 }else if(section==="setting"){
  const key=v(form,"key");let value:unknown;try{value=JSON.parse(v(form,"value"));}catch{value=v(form,"value");}
  if(!key)throw new Error("مفتاح الإعداد مطلوب.");
  const {error}=await db.from("site_settings").upsert({key,value,updated_at:new Date().toISOString()},{onConflict:"key"});if(error)throw new Error(error.message);
 }else throw new Error("قسم غير معروف.");
 refresh();redirect("/admin/content?saved=1");
}
export async function deleteContent(form:FormData){
 const db=await adminDb(),section=v(form,"section"),id=v(form,"id");
 const tables:Record<string,string>={experience:"experiences",education:"education",skill:"skills",certificate:"certificates",social:"social_links"};
 const table=tables[section];if(!table||!id)throw new Error("طلب حذف غير صالح.");
 const {error}=await db.from(table).delete().eq("id",id);if(error)throw new Error(error.message);
 refresh();
}
export async function updateMessageStatus(form:FormData){
 const db=await adminDb(),id=v(form,"id"),status=v(form,"status");
 if(!id)throw new Error("معرّف الرسالة مطلوب.");
 if(!["new","read","replied","archived"].includes(status))throw new Error("حالة الرسالة غير صالحة.");
 const {error}=await db.from("messages").update({status}).eq("id",id);if(error)throw new Error(error.message);
 revalidatePath("/admin/content");revalidatePath("/admin");
}