import { staffErrorText } from "../../utils/staffError";
import { LoadError } from "../../components/ui/LoadError";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock3,
  ExternalLink,
  Link2,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { SplitWorkspace } from "../../components/layout/SplitWorkspace";
import { useDetailView } from "../../components/layout/useDetailView";
import {
  ListPagination,
} from "../../components/ui/ListPagination";
import { useListPagination } from "../../components/ui/useListPagination";
import {
  getRpSubmissions,
  getRpRewardGuidelines,
  reviewRpSubmission,
  supersedeRpSubmission,
  getRpSubmissionEvents,
  announceDiscordReview,
} from "./rpQueueService";
import { CreateSubmissionModal } from "./CreateSubmissionModal";
import { DiscordCount } from "./DiscordCount";
import { isDiscordSubmission, savedDiscordCount } from "./discordLink";

const filters = [
  { id: "pending", label: "รอตรวจ" },
  { id: "revision", label: "ส่งกลับแก้ไข" },
  { id: "approved", label: "อนุมัติแล้ว" },
  { id: "rejected", label: "ไม่ผ่าน" },
  { id: "superseded", label: "แทนที่แล้ว" },
  { id: "all", label: "ทั้งหมด" },
];

const statusLabels = {
  pending: "รอตรวจ",
  revision: "ส่งกลับแก้ไข",
  approved: "อนุมัติแล้ว",
  rejected: "ไม่ผ่าน",
  superseded: "แทนที่ด้วยรายการใหม่แล้ว",
};

const rewardGuidelines = {
  "โรลเพลย์": { rp: 8, favor: 1 },
  "เข้าร่วมกิจกรรม": { rp: 10, favor: 1 },
  "งานวาด / งานสร้างสรรค์": { rp: 6, favor: 0 },
  "ภารกิจ": { rp: 8, favor: 1 },
  "สำรวจ": { rp: 5, favor: 0 },
  "อื่น ๆ": { rp: 5, favor: 0 },
};

function suggestedReward(submission, guidelines = rewardGuidelines) {
  if (!submission || submission.status === "approved") {
    return { rp: submission?.awarded_rp || 0, favor: submission?.awarded_favor || 0 };
  }
  return guidelines[submission.submission_type] || guidelines["อื่น ๆ"] || { rp: 5, favor: 0 };
}

function SubmissionList({
  submissions,
  selectedId,
  loading,
  onSelect,
}) {
  if (loading) {
    return <p className="queue-message">กำลังโหลดคิวตรวจผลงาน...</p>;
  }

  if (!submissions.length) {
    return (
      <div className="queue-empty">
        <Clock3 size={24} />
        <strong>ไม่มีรายการในสถานะนี้</strong>
        <span>ผลงานที่ผู้เล่นส่งจะขึ้นที่นี่</span>
      </div>
    );
  }

  return (
    <div className="submission-list">
      {submissions.map((submission) => (
        <button
          type="button"
          key={submission.id}
          className={`submission-row ${
            submission.id === selectedId ? "selected" : ""
          }`}
          onClick={() => onSelect(submission)}
        >
          {submission.characters?.avatar_url ? (
            <img src={submission.characters.avatar_url} alt="" loading="lazy" decoding="async" />
          ) : (
            <div className="submission-avatar">
              {(submission.characters?.character_name || "?").slice(0, 1)}
            </div>
          )}
          <span>
            <strong>
              {submission.characters?.character_name || "ไม่พบตัวละคร"}
            </strong>
            <small>{submission.submission_type || "โรลเพลย์"}</small>
          </span>
          <time>
            {new Date(submission.submitted_at).toLocaleDateString("th-TH", {
              day: "numeric",
              month: "short",
            })}
          </time>
        </button>
      ))}
    </div>
  );
}

function SubmissionEvents({ submissionId }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getRpSubmissionEvents(submissionId).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(staffErrorText(loadError, "โหลดประวัติไม่สำเร็จ"));
      else setEvents(data || []);
    }).catch(() => { if (active) setError("เชื่อมต่อไม่ได้"); });
    return () => { active = false; };
  }, [submissionId]);
  return <div className="rp-event-list">
    {error ? <p role="alert">{error}</p> : events === null ? <p>กำลังโหลด…</p>
      : !events.length ? <p>ยังไม่มีประวัติการเปลี่ยนแปลง</p> : events.map((event) => (
        <article key={event.id}>
          <strong>{statusLabels[event.previous_data.status]} → {statusLabels[event.next_data.status]}</strong>
          <time>{new Date(event.changed_at).toLocaleString("th-TH")}</time>
          <a href={event.previous_data.role_url} target="_blank" rel="noreferrer">ลิงก์ก่อนแก้ไข</a>
          {event.previous_data.staff_note && <p>เหตุผลเดิม: {event.previous_data.staff_note}</p>}
          {event.next_data.staff_note && <p>หมายเหตุ: {event.next_data.staff_note}</p>}
          {event.next_data.superseded_by && <p>แทนที่ด้วยรายการ #{event.next_data.superseded_by}</p>}
        </article>
      ))}
  </div>;
}

function ReviewPanel({ submission, onReviewed, guidelines, submissions }) {
  const recommendation = suggestedReward(submission, guidelines);
  // ถ้าเคยกดนับไว้แล้ว ใช้แต้มจากผลนับแทนค่าเริ่มต้นตามประเภท
  const [rp, setRp] = useState(() => submission?.status === "approved"
    ? recommendation.rp : savedDiscordCount(submission)?.suggested_rp ?? recommendation.rp);
  // โรลที่นับจากดิสคอร์ดไม่แจกโปรดปราน (1 โปรดปราน = 10 RP)
  const [favor, setFavor] = useState(() => submission?.status !== "approved"
    && savedDiscordCount(submission)?.suggested_rp != null ? 0 : recommendation.favor);
  const [note, setNote] = useState(submission?.staff_note || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  if (!submission) {
    return (
      <section className="review-panel queue-empty">
        <Link2 size={28} />
        <strong>เลือกรายการเพื่อเริ่มตรวจ</strong>
        <span>รายละเอียดผลงานและเครื่องมือให้คะแนนจะแสดงตรงนี้</span>
      </section>
    );
  }

  async function submitReview(status) {
    if (submitting) return;
    if (status !== "approved" && !note.trim()) {
      setError("กรุณาระบุเหตุผลก่อนส่งกลับหรือไม่อนุมัติ");
      return;
    }

    setSubmitting(true);
    setError("");
    let reviewError;
    try {
      const result = await reviewRpSubmission({
        submissionId: submission.id,
        status,
        rp: Number(rp) || 0,
        favor: Number(favor) || 0,
        note: note.trim(),
        expectedUpdatedAt: submission.updated_at,
      });
      reviewError = result.error;
    } catch { reviewError = { message: "เชื่อมต่อไม่ได้ กรุณาโหลดคิวใหม่เพื่อตรวจผลก่อนลองอีกครั้ง" }; }
    finally { setSubmitting(false); }

    if (reviewError) {
      setError(reviewError.message?.includes("reload") ? "รายการเปลี่ยนแล้ว กรุณาโหลดคิวใหม่ก่อนตรวจ"
        : staffErrorText(reviewError, "บันทึกผลตรวจไม่สำเร็จ"));
      return;
    }
    if (status === "approved" && isDiscordSubmission(submission)) {
      try {
        const { data, error: announceError } = await announceDiscordReview(submission.id);
        if (announceError) {
          let code = "";
          try { code = (await announceError.context?.json())?.error || ""; } catch { /* ไม่มีรายละเอียด */ }
          window.alert(code === "cannot_post"
            ? "อนุมัติแล้ว แต่บอทตอบในเธรดไม่ได้ ให้เปิดสิทธิ์ Send Messages in Threads ให้ยศของบอท"
            : "อนุมัติแล้ว แต่บอทตอบในเธรดไม่สำเร็จ");
        } else if (data?.skipped === "not_counted") {
          window.alert("อนุมัติแล้ว รายการนี้ยังไม่ได้กดนับ บอทจึงไม่ได้ตอบในเธรด");
        }
      } catch { window.alert("อนุมัติแล้ว แต่ติดต่อบอทไม่ได้ บอทจึงไม่ได้ตอบในเธรด"); }
    }
    onReviewed();
  }

  const closed = ["approved", "superseded"].includes(submission.status);
  const replacements = submissions.filter((entry) => entry.id !== submission.id
    && entry.character_id === submission.character_id && ["pending", "revision", "approved"].includes(entry.status));

  async function closeDuplicate() {
    if (!replacementId || !note.trim() || submitting) return;
    setSubmitting(true); setError("");
    try {
      const { error: closeError } = await supersedeRpSubmission({ submissionId: submission.id,
        replacementId: Number(replacementId), note: note.trim(), expectedUpdatedAt: submission.updated_at });
      if (closeError) setError(closeError.message?.includes("reload") ? "รายการเปลี่ยนแล้ว กรุณาโหลดคิวใหม่"
        : staffErrorText(closeError, "ปิดรายการไม่สำเร็จ"));
      else onReviewed();
    } catch { setError("เชื่อมต่อไม่ได้ กรุณาลองใหม่"); }
    finally { setSubmitting(false); }
  }

  return (
    <section className="review-panel">
      <header className="review-header">
        <div>
          <span className={`queue-status ${submission.status}`}>
            {statusLabels[submission.status] || submission.status}
          </span>
          <h2>{submission.characters?.character_name || "ไม่พบตัวละคร"}</h2>
          <p>
            ผู้เล่น {submission.characters?.player_name || "—"} ·{" "}
            {submission.submission_type || "โรลเพลย์"}
          </p>
        </div>
        <a
          href={submission.role_url}
          target="_blank"
          rel="noreferrer"
          className="open-role-button"
        >
          เปิดผลงาน <ExternalLink size={15} />
        </a>
      </header>

      <div className="submission-info">
        <div>
          <span>ส่งเมื่อ</span>
          <strong>
            {new Date(submission.submitted_at).toLocaleString("th-TH")}
          </strong>
        </div>
        <div>
          <span>ผู้ร่วมงาน</span>
          <strong>{submission.participant_names || "ไม่มี"}</strong>
        </div>
        <div className="role-link">
          <span>ลิงก์ผลงานหรือหลักฐาน</span>
          <strong>{submission.role_url}</strong>
        </div>
      </div>

      <details className="rp-event-history" onToggle={(event) => setShowHistory(event.currentTarget.open)}>
        <summary>ประวัติรายการ #{submission.id}</summary>
        {showHistory && <SubmissionEvents submissionId={submission.id} />}
      </details>

      {submission.player_note && (
        <div className="player-note">
          <span>หมายเหตุจากผู้เล่น</span>
          <p>{submission.player_note}</p>
        </div>
      )}

      {closed ? <p className="player-note">{submission.status === "superseded"
        ? `ปิดแล้ว · แทนที่ด้วยรายการ #${submission.superseded_by} · ไม่มีการให้คะแนนเพิ่ม`
        : `อนุมัติแล้ว · ${submission.awarded_rp} RP · ${submission.awarded_favor} โปรดปราน`}
        {submission.staff_note && <span>{submission.staff_note}</span>}
      </p> : <div className="review-form">
        {isDiscordSubmission(submission) && <DiscordCount submission={submission}
          characterName={submission.characters?.character_name || "ตัวละครนี้"}
          onUse={(value) => { setRp(value); setFavor(0); }} />}
        <p className="player-note">
          ค่าแนะนำเริ่มต้นตามประเภทผลงาน ปรับได้ตามคุณภาพและผลที่เกิดขึ้นจริง
          {recommendation.note ? ` · ${recommendation.note}` : ""}
        </p>
        <div className="reward-fields">
          <label>
            RP ที่ได้รับ
            <input
              type="number"
              min="0"
              value={rp}
              onChange={(event) => setRp(event.target.value)}
            />
          </label>
          <label>
            โปรดปราน
            <input
              type="number"
              min="0"
              value={favor}
              onChange={(event) => setFavor(event.target.value)}
            />
          </label>
        </div>

        <label>
          ข้อความถึงผู้เล่น (ผู้เล่นเห็นข้อความนี้)
          <textarea
            rows="3"
            value={note}
            placeholder="แจ้งผล เหตุผล หรือสิ่งที่ต้องแก้ไข..."
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        {error && <p className="review-error">{error}</p>}

        <div className="review-actions">
          <button
            type="button"
            className="review-reject"
            disabled={submitting}
            onClick={() => submitReview("rejected")}
          >
            <X size={16} /> ไม่ผ่าน
          </button>
          <button
            type="button"
            className="review-revision"
            disabled={submitting}
            onClick={() => submitReview("revision")}
          >
            <RotateCcw size={16} /> ส่งกลับแก้ไข
          </button>
          <button
            type="button"
            className="review-approve"
            disabled={submitting}
            onClick={() => submitReview("approved")}
          >
            <Check size={16} /> อนุมัติและให้คะแนน
          </button>
        </div>
        <details className="rp-duplicate-tools">
          <summary>ปิดรายการซ้ำ</summary>
          <label>แทนที่ด้วยผลงานของตัวละครเดียวกัน
            <select value={replacementId} disabled={submitting} onChange={(event) => setReplacementId(event.target.value)}>
              <option value="">เลือกรายการที่ใช้ตรวจต่อ</option>
              {replacements.map((entry) => <option key={entry.id} value={entry.id}>
                #{entry.id} · {entry.submission_type} · {statusLabels[entry.status]} · {new Date(entry.submitted_at).toLocaleDateString("th-TH")}
              </option>)}
            </select>
          </label>
          {replacementId && <a href={replacements.find((entry) => String(entry.id) === replacementId)?.role_url} target="_blank" rel="noreferrer">เปิดลิงก์รายการที่เลือก</a>}
          <p>เขียนเหตุผลในข้อความด้านบน รายการนี้จะถูกซ่อนจากผู้เล่นและไม่ให้คะแนน</p>
          <button type="button" className="secondary-button" disabled={submitting || !replacementId || !note.trim()} onClick={closeDuplicate}>ปิดเป็นรายการที่ถูกแทนที่</button>
        </details>
      </div>}
    </section>
  );
}

export function RpQueue({ focus, onWorkChanged }) {
  const view = useDetailView(focus);
  const [submissions, setSubmissions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState(focus?.filter || "pending");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [guidelines, setGuidelines] = useState(rewardGuidelines);

  async function loadQueue(preferredId, preserveCurrent = true) {
    setLoading(true);
    const { data, error } = await getRpSubmissions();

    if (error) {
      setLoadError(staffErrorText(error, "โหลดผลงานไม่สำเร็จ"));
    } else {
      setLoadError("");
      setSubmissions(data || []);
      setSelected((current) => {
        const selectedId =
          preferredId || (preserveCurrent ? current?.id : null);
        return data?.find((item) => item.id === selectedId) || null;
      });
    }
    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => loadQueue(focus?.id), 0);
    return () => window.clearTimeout(timer);
  }, [focus?.id]);

  useEffect(() => {
    let active = true;
    getRpRewardGuidelines().then(({ data, error }) => {
      if (!active || error || !data?.length) return;
      setGuidelines(Object.fromEntries(data.map((row) => [
        row.submission_type,
        {
          rp: row.recommended_rp,
          favor: row.recommended_favor,
          note: row.note,
        },
      ])));
    });
    return () => { active = false; };
  }, []);

  const filteredSubmissions = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("th");
    const matches = submissions.filter((submission) => {
      const matchesFilter =
        filter === "all" || submission.status === filter;
      const text = [
        submission.characters?.character_name,
        submission.characters?.player_name,
        submission.submission_type,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("th");
      return matchesFilter && (!keyword || text.includes(keyword));
    });
    // งานค้างเรียงจากเก่าสุด
    return ["pending", "revision"].includes(filter)
      ? matches.sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at)) : matches;
  }, [filter, search, submissions]);

  const submissionPages = useListPagination(
    filteredSubmissions,
    6,
    `${filter}|${search}`,
    focus?.id,
  );

  return (
    <>
      <SplitWorkspace className="queue-workspace" view={view}>
        <aside className="queue-directory">
          <div className="queue-tools">
            <div>
              <div>
                <h2>คิวตรวจผลงาน</h2>
                <span>{filteredSubmissions.length} รายการ</span>
              </div>
              <button
                type="button"
                className="add-submission-button"
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={14} /> เพิ่มผลงาน
              </button>
            </div>
            <div className="search-box">
              <Search size={17} />
              <input
                type="search"
                value={search}
                placeholder="ค้นหาตัวละครหรือผู้เล่น"
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <label className="queue-status-filter">
              <span>สถานะ</span>
              <select
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setSelected(null);
                }}
              >
                {filters.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          </div>
          {loadError ? <LoadError message={loadError} onRetry={() => loadQueue()} /> : (
          <SubmissionList
            submissions={submissionPages.pageItems}
            selectedId={selected?.id}
            loading={loading}
            onSelect={(submission) => { setSelected(submission); view.show(); }}
          />
          )}
          <ListPagination
            currentPage={submissionPages.currentPage}
            totalPages={submissionPages.totalPages}
            onPageChange={(page) => {
              submissionPages.setPage(page);
              setSelected(null);
            }}
            label="หน้าคิวตรวจผลงาน"
          />
        </aside>

        <ReviewPanel
          key={selected?.id || "empty"}
          submission={selected}
          guidelines={guidelines}
          submissions={submissions}
          onReviewed={() => { onWorkChanged(); view.close(); loadQueue(null, false); }}
        />
      </SplitWorkspace>

      {showCreateModal && (
        <CreateSubmissionModal
          onClose={() => setShowCreateModal(false)}
          onCreated={async (submissionId) => {
            setShowCreateModal(false);
            setFilter("pending");
            onWorkChanged();
            await loadQueue(submissionId);
          }}
        />
      )}
    </>
  );
}
