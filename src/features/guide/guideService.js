import { supabase } from "../../supabase";

const COLUMNS = "id,slug,kind,title,subtitle,body,level,highlight,sort_order,published,updated_at";
const IMAGE_WIDTH = 1000;

/** เว็บผู้เล่นอยู่โดเมนเดียวกันบนเว็บจริง ส่วนในเครื่องเปิดอีกพอร์ต */
export const PLAYER_SITE = import.meta.env.DEV
  ? "http://localhost:5173/"
  : `${window.location.origin}/lanzhou-player/`;

export function getGuidePages() {
  return supabase.from("guide_pages").select(COLUMNS).order("sort_order").order("id");
}

/** updatedAt คือรุ่นที่เปิดมาแก้ ถ้ามีคนอื่นบันทึกไปก่อน จะไม่เขียนทับ (data เป็น null) */
export function saveGuidePage(id, form, updatedAt) {
  const row = {
    slug: form.slug.trim(),
    kind: form.kind,
    title: form.title.trim(),
    subtitle: form.subtitle.trim() || null,
    body: form.body.trim(),
    level: form.level,
    highlight: form.highlight,
    sort_order: Number(form.sort_order) || 0,
    published: form.published,
    updated_at: new Date().toISOString(),
  };
  const query = id
    ? supabase.from("guide_pages").update(row).eq("id", id).eq("updated_at", updatedAt)
    : supabase.from("guide_pages").insert(row);
  return query.select(COLUMNS).maybeSingle();
}

export function deleteGuidePage(id) {
  return supabase.from("guide_pages").delete().eq("id", id);
}

/** ย่อภาพก่อนเก็บ จะได้ไม่เปลืองพื้นที่ฟรีและเปิดเร็วบนมือถือ */
export async function uploadGuideImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, IMAGE_WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("guide").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) return { url: null, error };
    return { url: supabase.storage.from("guide").getPublicUrl(path).data.publicUrl, error: null };
  } catch {
    return { url: null, error: { message: "เปิดไฟล์ภาพนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG" } };
  }
}
