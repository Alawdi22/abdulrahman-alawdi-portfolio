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
  const status = value(form, "status") || "draft";
  const sortOrder = Number(value(form, "sort_order") || 0);
  if (!slug || !ar || !en) throw new Error("الرابط والعنوانان العربي والإنجليزي مطلوبة.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("الرابط يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.");
  if (!["draft", "published", "archived"].includes(status)) throw new Error("حالة المشروع غير صالحة.");
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) throw new Error("ترتيب المشروع غير صالح.");
  const { data, error } = await db.from("projects").insert({
    slug, status,
    featured: form.get("featured") === "on",
    client_name: value(form, "client_name") || null,
    project_url: value(form, "project_url") || null,
    project_date: value(form, "project_date") || null,
    sort_order: sortOrder,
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
  const slug = value(form, "slug");
  const titleAr = value(form, "title_ar");
  const titleEn = value(form, "title_en");
  const status = value(form, "status");
  if (!id || !slug || !titleAr || !titleEn) {
    throw new Error("معرّف المشروع والرابط والعنوانان العربي والإنجليزي مطلوبة.");
  }
  if (!["draft", "published", "archived"].includes(status)) {
    throw new Error("حالة المشروع غير صالحة.");
  }
  const { error } = await db.from("projects").update({
    slug, status,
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
      project_id: id, locale, title: locale === "ar" ? titleAr : titleEn,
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
  if (!id) throw new Error("معرّف المشروع مطلوب.");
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
  const titleAr = value(form, "title_ar");
  const titleEn = value(form, "title_en");
  if (!id || !titleAr || !titleEn) throw new Error("معرّف الخدمة واسماها بالعربية والإنجليزية مطلوبة.");
  const { error } = await db.from("services").update({
    icon: value(form, "icon") || null, is_active: form.get("is_active") === "on",
    sort_order: Number(value(form, "sort_order") || 0),
  }).eq("id", id);
  if (error) throw new Error(error.message);
  for (const locale of ["ar", "en"] as const) {
    const suffix = locale === "ar" ? "_ar" : "_en";
    const { error: tError } = await db.from("service_translations").upsert({
      service_id: id, locale, title: locale === "ar" ? titleAr : titleEn,
      description: value(form, "description" + suffix) || null,
    }, { onConflict: "service_id,locale" });
    if (tError) throw new Error(tError.message);
  }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/services");
  redirect("/admin/services?updated=1");
}

export async function deleteService(form: FormData) {
  const db = await adminClient();
  const id = value(form, "id");
  if (!id) throw new Error("معرّف الخدمة مطلوب.");
  const { error } = await db.from("services").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/services");
}

export async function uploadProjectImage(form: FormData) {
  const db = await adminClient();
  const projectId = value(form, "project_id");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) throw new Error("معرّف المشروع غير صالح.");
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) throw new Error("اختر صورة أولاً.");
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) throw new Error("الصيغ المدعومة: JPG وPNG وWebP وGIF فقط.");
  if (file.size > 4 * 1024 * 1024) throw new Error("الحد الأقصى لحجم الصورة 4 ميجابايت.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-90);
  const path = `${projectId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await db.storage.from("portfolio-media").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw new Error(uploadError.message);
  await db.from("project_media").update({ is_cover: false }).eq("project_id", projectId);
  const { error } = await db.from("project_media").insert({
    project_id: projectId, storage_path: path, media_type: "image",
    alt_ar: value(form, "alt_ar") || null, alt_en: value(form, "alt_en") || null,
    is_cover: true, sort_order: Number(value(form, "sort_order") || 0),
  });
  if (error) {
    await db.storage.from("portfolio-media").remove([path]);
    throw new Error(error.message);
  }
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/projects");
  redirect("/admin/projects?image=uploaded");
}

export async function deleteProjectImage(form: FormData) {
  const db = await adminClient();
  const id = value(form, "media_id");
  if (!id) throw new Error("معرّف الصورة مطلوب.");
  const { data: media, error: lookupError } = await db
    .from("project_media")
    .select("storage_path")
    .eq("id", id)
    .single();
  if (lookupError || !media) throw new Error(lookupError?.message || "الصورة غير موجودة.");
  const { error } = await db.from("project_media").delete().eq("id", id);
  if (error) throw new Error(error.message);
  const { error: storageError } = await db.storage.from("portfolio-media").remove([media.storage_path]);
  if (storageError) throw new Error(storageError.message);
  revalidatePath("/"); revalidatePath("/en"); revalidatePath("/admin/projects");
}
