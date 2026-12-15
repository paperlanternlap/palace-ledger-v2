import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, ImagePlus, Plus, Save, Search, Star, Trash2 } from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
import { LoadError } from "../../components/ui/LoadError";
import { staffErrorText } from "../../utils/staffError";
import { deleteGuidePage, getGuidePages, PLAYER_SITE, saveGuidePage, uploadGuideImage } from "./guideService";
import "../story/story.css";
import "./guide.css";

const GROUPS = [
  { id: "basic", label: "เรื่องพื้นฐาน", match: (page) => page.kind === "scene" && page.level === "basic" },
  { id: "complex", label: "เรื่องซับซ้อน", match: (page) => page.kind === "scene" && page.level === "complex" },
  { id: "faq", label: "คำถามที่พบบ่อย", match: (page) => page.kind === "faq" },
];

const SNIPPETS = [
  ["ข้อจำกัด", "## ข้อจำกัด\n- "],
  ["สิ่งที่จะได้", "## สิ่งที่จะได้\n- "],
  ["จุดที่คนมักพลาด", "## จุดที่คนมักพลาด\n- "],
  ["ขั้นตอน", "## ขั้นตอน\n### ชื่อขั้นแรก\nอธิบายว่าต้องทำอะไร"],
  ["โอกาส", "## โอกาส: ชื่อหัวข้อ\n- 60% สำเร็จ | ได้อะไร\n- 40% พลาด | เกิดอะไรขึ้น"],
  ["ถ้าพลาด", "## ถ้าพลาด\n- เหตุการณ์ | ผลที่ตามมา"],
];

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function emptyPage(kind, pages) {
  return {
    slug: `p-${Date.now().toString(36)}`,
    kind,
    title: "",
    subtitle: "",
    body: kind === "scene" ? SNIPPETS.slice(0, 4).map(([, text]) => text).join("\n\n") : "",
    level: "basic",
    highlight: "none",
    sort_order: Math.max(0, ...pages.map((page) => page.sort_order)) + 10,
    published: false,
  };
}

const toForm = (page) => ({ ...page, subtitle: page.subtitle || "" });
const draftKey = (id) => `guide-draft-${id}`;

/** ที่พิมพ์ค้างไว้เก็บในเครื่องนี้ เผลอเปลี่ยนหน้าแล้วกลับมาแก้ต่อได้ */
function readDraft(id, updatedAt) {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(id)));
    return saved && saved.updatedAt === updatedAt ? saved.form : null;
  } catch {
    return null;
  }
}

function writeDraft(id, draft) {
  try {
    if (draft) localStorage.setItem(draftKey(id), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(id));
  } catch {
    // เก็บไม่ได้ก็ยังแก้และบันทึกได้ตามปกติ
  }
}

function Preview({ form }) {
  const frameRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const handle = (event) => {
      if (event.source === frameRef.current?.contentWindow && event.data?.type === "guide-preview-ready") setReady(true);
    };
    window.addEventListener("message", handle);
    return () => window.removeEventListener("message", handle);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const { title, subtitle, body } = form;
    frameRef.current?.contentWindow?.postMessage({ type: "guide-preview", page: { title, subtitle, body } }, new URL(PLAYER_SITE).origin);
  }, [form, ready]);

  return <iframe ref={frameRef} className="guide-preview" title="ตัวอย่างที่ผู้เล่นจะเห็น" src={`${PLAYER_SITE}#/guide-preview`} />;
}

export function GuideManager() {
  const view = useDetailView();
  const [pages, setPages] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);
  const [restored, setRestored] = useState(false);
  const [tab, setTab] = useState("edit");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const bodyRef = useRef(null);

  const load = useCallback(async () => {
    const result = await getGuidePages();
    if (result.error) setError(staffErrorText(result.error, "โหลดคู่มือไม่สำเร็จ"));
    else {
      setError("");
      setPages(result.data);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!pages) {
    return error
      ? <LoadError message={error} onRetry={load} />
      : <div className="request-empty">กำลังโหลดคู่มือ...</div>;
  }

  const selected = pages.find((page) => page.id === selectedId) || null;
  const isFaq = form?.kind === "faq";
  const slugOk = form && SLUG.test(form.slug) && !pages.some((page) => page.id !== selected?.id && page.slug === form.slug);
  const link = form ? `${PLAYER_SITE}#/guide/${form.slug}` : "";
  const term = search.trim().toLowerCase();

  function open(id, page) {
    const draft = readDraft(id, page.updated_at);
    setSelectedId(id);
    setForm(draft || toForm(page));
    setRestored(Boolean(draft));
    setTab("edit");
    setError("");
    view.show();
  }

  function update(field, value) {
    const next = { ...form, [field]: value };
    setForm(next);
    writeDraft(selectedId, { form: next, updatedAt: selected?.updated_at });
  }

  function discard() {
    writeDraft(selectedId, null);
    setRestored(false);
    setForm(selected ? toForm(selected) : emptyPage(form.kind, pages));
  }

  function insert(text) {
    const area = bodyRef.current;
    const at = area?.selectionStart ?? form.body.length;
    const before = form.body.slice(0, at).replace(/\n*$/, "");
    const after = form.body.slice(area?.selectionEnd ?? at).replace(/^\n*/, "");
    const head = before ? `${before}\n\n${text}` : text;
    update("body", after ? `${head}\n\n${after}` : head);
    window.requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(head.length, head.length);
    });
  }

  async function addImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy("image");
    setError("");
    const result = await uploadGuideImage(file);
    setBusy("");
    if (result.error) return setError(staffErrorText(result.error, "ใส่ภาพไม่สำเร็จ"));
    insert(`[ภาพ: ${result.url} | คำอธิบายภาพ]`);
  }

  async function save(event) {
    event.preventDefault();
    if (!form.title.trim()) return setError(isFaq ? "พิมพ์คำถามก่อน" : "ใส่ชื่อเรื่องก่อน");
    if (!slugOk) return setError("ชื่อลิงก์ต้องเป็นอังกฤษตัวเล็ก ตัวเลข หรือขีดกลาง และไม่ซ้ำกับเรื่องอื่น");
    setBusy("save");
    setError("");
    const result = await saveGuidePage(selected?.id, form, selected?.updated_at);
    setBusy("");
    if (result.error) return setError(staffErrorText(result.error, "บันทึกไม่สำเร็จ"));
    if (!result.data) return setError("มีคนบันทึกเรื่องนี้ไปก่อนแล้ว คัดลอกที่พิมพ์ไว้ แล้วโหลดหน้าใหม่ก่อนแก้ต่อ");
    writeDraft(selectedId, null);
    const rest = pages.filter((page) => page.id !== result.data.id);
    setPages([...rest, result.data].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id));
    setSelectedId(result.data.id);
    setForm(toForm(result.data));
    setRestored(false);
    setNotice(result.data.published ? "บันทึกแล้ว ผู้เล่นเห็นเมื่อเปิดหรือรีเฟรชหน้า" : "บันทึกเป็นร่างแล้ว ผู้เล่นยังไม่เห็น");
  }

  async function remove() {
    if (!window.confirm(`ลบ "${selected.title}" ถาวรใช่ไหม\nถ้าแค่ไม่อยากให้ผู้เล่นเห็น ให้ปิด "เผยแพร่" แทน`)) return;
    setBusy("save");
    const result = await deleteGuidePage(selected.id);
    setBusy("");
    if (result.error) return setError(staffErrorText(result.error, "ลบไม่สำเร็จ"));
    writeDraft(selected.id, null);
    setPages(pages.filter((page) => page.id !== selected.id));
    setSelectedId(null);
    setForm(null);
    view.close();
  }

  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("คัดลอกลิงก์แล้ว");
    } catch {
      window.prompt("คัดลอกลิงก์นี้", url);
    }
  }

  const message = (error || notice) && <p className={`${error ? "story-error" : "story-notice"} guide-message`} role="status">{error || notice}</p>;

  return (
    <section className="story-admin guide-admin">
      <div className="guide-bar">
        <p>ใครมีลิงก์ก็อ่านได้โดยไม่ต้องมี username ห้ามใส่สปอยล์</p>
        <button type="button" className="secondary-button" onClick={() => copyLink(`${PLAYER_SITE}#/guide`)}><Copy size={15} /> ลิงก์คู่มือทั้งเล่ม</button>
      </div>
      {!form && message}

      <SplitWorkspace className="story-workspace" view={view}>
        <aside className="story-locations">
          <label className="story-search">
            <Search size={14} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาในคู่มือ" aria-label="ค้นหาในคู่มือ" />
          </label>
          <div className="guide-add">
            <button type="button" onClick={() => open("new-scene", emptyPage("scene", pages))}><Plus size={14} /> เรื่อง</button>
            <button type="button" onClick={() => open("new-faq", emptyPage("faq", pages))}><Plus size={14} /> คำถาม</button>
          </div>
          <div className="story-location-list">
            {GROUPS.map((group) => {
              const list = pages.filter((page) => group.match(page) && `${page.title} ${page.body}`.toLowerCase().includes(term));
              return list.length > 0 && (
                <div key={group.id}>
                  <h3 className="guide-group">{group.label}</h3>
                  {list.map((page) => (
                    <button key={page.id} type="button" aria-pressed={page.id === selectedId} onClick={() => open(page.id, page)}>
                      <span><strong>{page.title}</strong><small>{page.published ? "เผยแพร่แล้ว" : "ร่าง ผู้เล่นยังไม่เห็น"}</small></span>
                      {page.highlight !== "none" && <Star className="guide-star" size={15} aria-label="ขึ้นเด่นหน้าแรก" />}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </aside>

        <div className="story-beats">
          {!form ? <div className="request-empty">เลือกเรื่องทางซ้าย หรือเพิ่มเรื่องใหม่</div> : (
            <form className="guide-form" onSubmit={save}>
              {restored && <p className="guide-draft">นี่คือที่พิมพ์ค้างไว้ ยังไม่ได้บันทึก <button type="button" onClick={discard}>ทิ้งที่ค้างไว้</button></p>}
              <label>{isFaq ? "คำถาม" : "ชื่อเรื่อง"}<input value={form.title} onChange={(event) => update("title", event.target.value)} /></label>
              {!isFaq && <label>คำโปรยใต้ชื่อ<input value={form.subtitle} onChange={(event) => update("subtitle", event.target.value)} /></label>}

              <div className="guide-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "edit"} onClick={() => setTab("edit")}>แก้เนื้อหา</button>
                <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")}>ดูตัวอย่าง</button>
              </div>
              {tab === "preview" ? <Preview form={form} /> : (
                <>
                  <div className="guide-tools">
                    {!isFaq && SNIPPETS.map(([label, text]) => <button type="button" key={label} onClick={() => insert(text)}>+ {label}</button>)}
                    <label className="guide-upload">
                      <ImagePlus size={15} /> {busy === "image" ? "กำลังใส่ภาพ..." : "ใส่ภาพ"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={addImage} />
                    </label>
                  </div>
                  <textarea ref={bodyRef} rows={20} aria-label="เนื้อหา" value={form.body} onChange={(event) => update("body", event.target.value)} />
                  <details className="guide-help">
                    <summary>วิธีพิมพ์</summary>
                    <ul>
                      <li><code>## หัวข้อ</code> ขึ้นหัวข้อใหม่ ชื่อหัวข้อบนปุ่มด้านบนจะจัดหน้าให้เอง</li>
                      <li><code>### ชื่อขั้น</code> แบ่งขั้นในหัวข้อ “ขั้นตอน” ภาพที่อยู่ในขั้นนั้นจะไปอยู่ด้านข้าง</li>
                      <li><code>- ข้อความ</code> เป็นข้อๆ · <code>1. ข้อความ</code> เป็นลำดับ · <code>**คำ**</code> ตัวหนา</li>
                      <li><code>- หัวข้อ | คำอธิบาย</code> ใช้ใน “โอกาส” และ “ถ้าพลาด”</li>
                      <li><code>[คำที่กดได้](https://...)</code> ลิงก์ไปเว็บอื่น หรือใส่ชื่อลิงก์ของเรื่องอื่นในวงเล็บแทน</li>
                    </ul>
                  </details>
                </>
              )}

              <div className="guide-options">
                {!isFaq && <label>หมวดในสารบัญ
                  <select value={form.level} onChange={(event) => update("level", event.target.value)}>
                    <option value="basic">เรื่องพื้นฐาน</option>
                    <option value="complex">เรื่องซับซ้อน</option>
                  </select>
                </label>}
                <label>ขึ้นเด่นหน้าแรก
                  <select value={form.highlight} onChange={(event) => update("highlight", event.target.value)}>
                    <option value="none">ไม่ขึ้น</option>
                    <option value="common">{isFaq ? "ขึ้นเด่น" : "แถวเรื่องที่ทำบ่อย"}</option>
                    {!isFaq && <option value="plan">แถวแผนและความเสี่ยง</option>}
                  </select>
                </label>
                <label>ลำดับ (น้อยขึ้นก่อน)<input type="number" value={form.sort_order} onChange={(event) => update("sort_order", event.target.value)} /></label>
              </div>
              <label>ชื่อลิงก์ (ภาษาอังกฤษ)
                <span className="guide-link">
                  <input value={form.slug} aria-invalid={!slugOk} onChange={(event) => update("slug", event.target.value.toLowerCase())} />
                  <button type="button" className="secondary-button" disabled={!slugOk} onClick={() => copyLink(link)}><Copy size={15} /> คัดลอกลิงก์</button>
                </span>
                {selected && form.slug !== selected.slug && <small>ลิงก์เดิมที่แปะไว้ในดอคจะเปิดเรื่องนี้ไม่ได้อีก</small>}
              </label>

              <div className="guide-actions">
                {message}
                {selected && <button type="button" className="danger-button" disabled={Boolean(busy)} onClick={remove}><Trash2 size={15} /> ลบ</button>}
                <label className="guide-publish"><input type="checkbox" checked={form.published} onChange={(event) => update("published", event.target.checked)} /> เผยแพร่ให้ผู้เล่นเห็น</label>
                <button type="submit" className="primary-button" disabled={Boolean(busy)}><Save size={15} /> {busy === "save" ? "กำลังบันทึก..." : form.published ? "บันทึกและเผยแพร่" : "บันทึกร่าง"}</button>
              </div>
            </form>
          )}
        </div>
      </SplitWorkspace>
    </section>
  );
}
