"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function adminClient() {
  const db = await createClient();
  if (!db) throw new Error("إعدادات قاعدة البيانات غير مكتملة.");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") throw new Error("ليس لديك صلاحية تنفيذ هذا الإجراء.");
  return db;
}
const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export async function createProject(form: FormData) {
  const db = await adminClient();
  const slug = value(form, "slug");
  const ar = value(form, "title_ar");
  const en = value(form, "title_en");
  if (!slug || !ar || !en) throw new Error("الرابط والعنوانان العربي والإنجليزي مطلوبة.");
  const { data, error } = await db.from("projects").insert({
    slug, status: value(form, "status") || "draft",
    featured: form.get("featured") === "on",
    client_name: value(form, "client_name") || null,
    project_url: value(form, "project_url") || null,
    project_date: value(form, "project_date") || null,
    sort_order: Number(value(form, "sort_order") || 0),
  }).select("id").single();
  if (error || !data) throw new Error(error?.message || "تعذر إنشاء المشروع.");
  const { error: translationError } = await db.from("project_translations").insert([
    { project_id: data.id, locale: "ar", title: ar, short_description: value(form, "short_ar") || null, description: value(form, "description_ar") || null },
    { project_id: data.id, locale: "en", title: en, short_description: value(form, "short_en") || null, description: value(form, "description_en") || null },
  ]);
  if (translationError) {
    await db.from("projects").delete().eq("id", data.id);
    throw new Error(translationError.message);
  }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin"); revalidatePath("/admin/projects");
  redirect("/admin/projects?created=1");
}

export async function updateProject(form: FormData) {
  const db = await adminClient();
  const id = value(form, "id");
  const { error } = await db.from("projects").update({
    slug: value(form, "slug"), status: value(form, "status"),
    featured: form.get("featured") === "on",
    client_name: value(form, "client_name") || null,
    project_url: value(form, "project_url") || null,
    project_date: value(form, "project_date") || null,
    sort_order: Number(value(form, "sort_order") || 0),
  }).eq("id", id);
  if (error) throw new Error(error.message);
  for (const locale of ["ar", "en"] as const) {
    const suffix = locale === "ar" ? "_ar" : "_en";
    const { error: tError } = await db.from("project_translations").upsert({
      project_id: id, locale, title: value(form, "title" + suffix),
      short_description: value(form, "short" + suffix) || null,
      description: value(form, "description" + suffix) || null,
    }, { onConflict: "project_id,locale" });
    if (tError) throw new Error(tError.message);
  }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/projects");
  redirect("/admin/projects?updated=1");
}

export async function deleteProject(form: FormData) {
  const db = await adminClient();
  const id = value(form, "id");
  const { error } = await db.from("projects").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin"); revalidatePath("/admin/projects");
}

export async function createService(form: FormData) {
  const db = await adminClient();
  const ar = value(form, "title_ar");
  const en = value(form, "title_en");
  if (!ar || !en) throw new Error("اسم الخدمة مطلوب باللغتين.");
  const { data, error } = await db.from("services").insert({
    icon: value(form, "icon") || null,
    is_active: form.get("is_active") === "on",
    sort_order: Number(value(form, "sort_order") || 0),
  }).select("id").single();
  if (error || !data) throw new Error(error?.message || "تعذر إنشاء الخدمة.");
  const { error: tError } = await db.from("service_translations").insert([
    { service_id: data.id, locale: "ar", title: ar, description: value(form, "description_ar") || null },
    { service_id: data.id, locale: "en", title: en, description: value(form, "description_en") || null },
  ]);
  if (tError) { await db.from("services").delete().eq("id", data.id); throw new Error(tError.message); }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/services");
  redirect("/admin/services?created=1");
}

export async function updateService(form: FormData) {
  const db = await adminClient();
  const id = value(form, "id");
  const { error } = await db.from("services").update({
    icon: value(form, "icon") || null, is_active: form.get("is_active") === "on",
    sort_order: Number(value(form, "sort_order") || 0),
  }).eq("id", id);
  if (error) throw new Error(error.message);
  for (const locale of ["ar", "en"] as const) {
    const suffix = locale === "ar" ? "_ar" : "_en";
    const { error: tError } = await db.from("service_translations").upsert({
      service_id: id, locale, title: value(form, "title" + suffix),
      description: value(form, "description" + suffix) || null,
    }, { onConflict: "service_id,locale" });
    if (tError) throw new Error(tError.message);
  }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/services");
  redirect("/admin/services?updated=1");
}

export async function deleteService(form: FormData) {
  const db = await adminClient();
  const { error } = await db.from("services").delete().eq("id", value(form, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/services");
}
