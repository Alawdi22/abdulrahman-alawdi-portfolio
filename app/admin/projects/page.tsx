import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createProject, updateProject, deleteProject } from "./actions";

type Translation = { locale: string; title: string; short_description: string | null; description: string | null };
type Project = { id: string; slug: string; status: string; featured: boolean; client_name: string | null; project_url: string | null; project_date: string | null; sort_order: number; project_translations: Translation[] };

const field = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal";
function TextField({label,name,value="",type="text"}:{label:string;name:string;value?:string;type?:string}) { return <label className="block text-sm font-semibold">{label}<input className={field} name={name} type={type} defaultValue={value}/></label>; }
export default async function ProjectsPage() {
 const db=await createClient(); if(!db) return <main className="p-8">إعدادات Supabase غير مكتملة.</main>;
 const {data:{user}}=await db.auth.getUser(); if(!user) redirect("/admin/login");
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle(); if(profile?.role!=="admin") return <main dir="rtl" className="p-10">غير مصرح لك.</main>;
 const {data,error}=await db.from("projects").select("id,slug,status,featured,client_name,project_url,project_date,sort_order,project_translations(locale,title,short_description,description)").order("sort_order").order("created_at",{ascending:false});
 if(error) return <main dir="rtl" className="p-8 text-red-700">تعذر تحميل المشاريع: {error.message}</main>;
 const projects=(data??[]) as Project[];
 const t=(p:Project,l:string)=>p.project_translations?.find(x=>x.locale===l);
 return <main dir="rtl" className="min-h-screen bg-[#f7f8f6]"><header className="border-b bg-white px-5 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><div><Link href="/admin" className="text-sm font-bold text-teal">← لوحة التحكم</Link><h1 className="mt-2 text-2xl font-black">إدارة المشاريع</h1></div><Link href="/" className="text-sm font-bold">عرض الموقع ↗</Link></div></header><div className="mx-auto max-w-6xl space-y-8 px-5 py-8">
 <section className="rounded-2xl border bg-white p-6"><h2 className="mb-5 text-lg font-black">إضافة مشروع جديد</h2><form action={createProject} className="grid gap-4 md:grid-cols-2">
 <TextField label="عنوان المشروع بالعربية *" name="title_ar"/><TextField label="Project title (English) *" name="title_en"/>
 <TextField label="رابط المشروع (slug) *" name="slug"/><TextField label="اسم العميل" name="client_name"/>
 <TextField label="رابط خارجي" name="project_url"/><TextField label="تاريخ المشروع" name="project_date" type="date"/>
 <TextField label="وصف مختصر بالعربية" name="short_ar"/><TextField label="Short description (English)" name="short_en"/>
 <TextField label="الوصف بالعربية" name="description_ar"/><TextField label="Description (English)" name="description_en"/>
 <TextField label="ترتيب العرض" name="sort_order" value="0" type="number"/><label className="block text-sm font-semibold">الحالة<select name="status" className={field}><option value="draft">مسودة</option><option value="published">منشور</option><option value="archived">مؤرشف</option></select></label>
 <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="featured"/> مشروع مميز</label>
 <div className="md:col-span-2"><button className="rounded-xl bg-[#123047] px-6 py-3 font-bold text-white">حفظ المشروع</button></div></form></section>
 <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-lg font-black">المشاريع الحالية ({projects.length})</h2></div>
 {projects.map(p=><article key={p.id} className="rounded-2xl border bg-white p-5"><form action={updateProject} className="grid gap-3 md:grid-cols-2">
 <input type="hidden" name="id" value={p.id}/><TextField label="العنوان العربي" name="title_ar" value={t(p,"ar")?.title}/><TextField label="العنوان الإنجليزي" name="title_en" value={t(p,"en")?.title}/>
 <TextField label="Slug" name="slug" value={p.slug}/><TextField label="العميل" name="client_name" value={p.client_name??""}/>
 <TextField label="الرابط" name="project_url" value={p.project_url??""}/><TextField label="التاريخ" name="project_date" value={p.project_date??""} type="date"/>
 <TextField label="وصف مختصر عربي" name="short_ar" value={t(p,"ar")?.short_description??""}/><TextField label="وصف مختصر إنجليزي" name="short_en" value={t(p,"en")?.short_description??""}/>
 <TextField label="الوصف العربي" name="description_ar" value={t(p,"ar")?.description??""}/><TextField label="الوصف الإنجليزي" name="description_en" value={t(p,"en")?.description??""}/>
 <TextField label="الترتيب" name="sort_order" value={String(p.sort_order)} type="number"/><label className="block text-sm font-semibold">الحالة<select name="status" defaultValue={p.status} className={field}><option value="draft">مسودة</option><option value="published">منشور</option><option value="archived">مؤرشف</option></select></label>
 <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="featured" defaultChecked={p.featured}/> مشروع مميز</label>
 <div className="flex flex-wrap items-center gap-3 md:col-span-2"><button className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white">حفظ التعديلات</button></div></form><form action={deleteProject} className="mt-3 border-t pt-3"><input type="hidden" name="id" value={p.id}/><button className="text-sm font-bold text-red-600">حذف المشروع</button></form></article>)}
 {projects.length===0&&<p className="rounded-2xl border border-dashed bg-white p-10 text-center text-slate-500">لا توجد مشاريع بعد. أضف مشروعك الأول من النموذج أعلاه.</p>}</section></div></main>;
}
