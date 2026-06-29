import { useState, useEffect, useRef } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";

// ─── Constants ────────────────────────────────────────────────────────────────

const FOUR_RS_TARGET = 15 * 60;

const DEFAULT_RESOURCES = [
  {
    id: 1,
    title: "4Rs",
    content: `1. Relabel: I am experiencing an intrusive thought and a compulsion to ____.
2. Reattribute: This is a symptom of OCD, caused by a neurological error, and is not reflective of reality. It's not my fault - it's the illness.
3. Refocus: The treatment for this is to teach my brain that we don't need to respond to false alarms. In order to do so, I will ____ for at least 15 minutes.`,
    pinned: true,
  },
  { id: 2, title: "Coping part 1 — physical comfort", content: "", pinned: true },
  { id: 3, title: "Coping part 2 — low-effort activities", content: "", pinned: true },
];

const DEFAULT_CHECKLISTS = {
  "Coping part 1 — physical comfort": [
    { text: "Drink water", done: false },
    { text: "Shower / wash face", done: false },
    { text: "Eat something small", done: false },
  ],
  "Coping part 2 — low-effort activities": [
    { text: "Scroll comfort content", done: false },
    { text: "Watch a familiar show", done: false },
    { text: "Low-effort game", done: false },
  ],
};

const MINDFULNESS_MESSAGES = [
  "Float like a dead fish.",
  "Notice what's here without changing it.",
  "You don't need to fix anything right now.",
  "If your mind wanders, that's fine.",
  "Come back when you notice.",
  "Just this moment.",
  "Allow things to be as they are.",
  "Lie in the quicksand.",
];

const NAV = [
  { id: "resources", label: "Resources" },
  { id: "erp", label: "ERP planner" },
  { id: "notes", label: "Notes" },
  { id: "practice", label: "Mindfulness Practice" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toYMD(d) {
  return d.toISOString().split("T")[0];
}

function fmtDate(ymd) {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function formatTime(s) {
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// ─── Firebase helpers ─────────────────────────────────────────────────────────

async function loadCollection(name) {
  const { collection: col, getDocs: get } = await import("firebase/firestore");
  const snap = await get(col(db, name));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// ─── Styles ───────────────────────────────────────────────────────────────────

function btn(type = "neutral") {
  const base = {
    fontFamily: "inherit",
    cursor: "pointer",
    transition: "all 0.18s ease",
    borderRadius: 999,
    fontWeight: 600,
    outline: "none",
  };
  if (type === "accent") {
    return {
      ...base,
      fontSize: 14,
      padding: "10px 18px",
      border: "1px solid #7FA88A",
      background: "#EDF5EF",
      color: "#5F8067",
    };
  }
  return {
    ...base,
    fontSize: 13,
    padding: "8px 14px",
    border: "1px solid #E7ECE8",
    background: "#FFFFFF",
    color: "#6F7B72",
  };
}

const inputStyle = {
  width: "100%",
  fontSize: 14,
  padding: "7px 10px",
  border: "1px solid #ddd",
  borderRadius: 6,
  boxSizing: "border-box",
  outline: "none",
  fontFamily: "inherit",
};

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [tab, setTab] = useState("resources");

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#FAFAF7",
        fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header
        style={{
          padding: "42px 32px 20px",
          borderBottom: "1px solid #E9ECE7",
          background: "#FAFAF7",
        }}
      >
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#2F3A32" }}>
            ☀️ Get Better Bitch ☀️
          </h1>
          <p style={{ marginTop: 10, marginBottom: 26, color: "#708074", fontSize: 15, lineHeight: 1.6 }}>
            WWMMD?
          </p>
          <nav style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                style={{
                  padding: "10px 18px",
                  borderRadius: 999,
                  border: tab === n.id ? "1px solid #7FA88A" : "1px solid #E4E8E2",
                  background: tab === n.id ? "#EDF5EF" : "#FFFFFF",
                  color: tab === n.id ? "#5F8067" : "#6F7B72",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all .18s ease",
                }}
              >
                {n.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 900,
          margin: "0 auto",
          padding: "32px",
          boxSizing: "border-box",
        }}
      >
        {tab === "resources" && <ResourcesTab setTab={setTab} />}
        {tab === "erp" && <ERPTab />}
        {tab === "notes" && <NotesTab />}
        {tab === "practice" && <PracticeTab />}
      </main>
    </div>
  );
}

// ─── ResourcesTab ─────────────────────────────────────────────────────────────

function ResourcesTab({ setTab }) {
  const [resources] = useState(DEFAULT_RESOURCES);
  const [editing, setEditing] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [checklists, setChecklists] = useState(DEFAULT_CHECKLISTS);

  // 4Rs timer state
  const [fourRsRunning, setFourRsRunning] = useState(false);
  const [lapSeconds, setLapSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [laps, setLaps] = useState([]);
  const [canRecommit, setCanRecommit] = useState(false);
  const [fourRsComplete, setFourRsComplete] = useState(false);

  useEffect(() => {
    if (!fourRsRunning) return;
    const interval = setInterval(() => {
      setLapSeconds((s) => s + 1);
      setTotalSeconds((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [fourRsRunning]);

  useEffect(() => {
    if (lapSeconds >= FOUR_RS_TARGET) setCanRecommit(true);
  }, [lapSeconds]);

  const toggleChecklistItem = (title, index) => {
    setChecklists((prev) => ({
      ...prev,
      [title]: prev[title].map((item, i) =>
        i === index ? { ...item, done: !item.done } : item
      ),
    }));
  };

  const update = (id, field, val) =>
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));

  const del = (id) => {
    setResources((prev) => prev.filter((r) => r.id !== id));
    if (editing === id) setEditing(null);
    if (expanded === id) setExpanded(null);
  };

  const add = () => {
    if (!newTitle.trim()) return;
    setResources((prev) => [
      ...prev,
      { id: Date.now(), title: newTitle.trim(), content: newContent.trim(), pinned: false },
    ]);
    setNewTitle("");
    setNewContent("");
    setAdding(false);
  };

  const startFourRs = (e) => {
    e.stopPropagation();
    setLapSeconds(0);
    setTotalSeconds(0);
    setLaps([]);
    setCanRecommit(false);
    setFourRsComplete(false);
    setFourRsRunning(true);
  };

  const stopFourRs = () => {
    setFourRsRunning(false);
    setLapSeconds(0);
    setTotalSeconds(0);
    setLaps([]);
    setCanRecommit(false);
    setFourRsComplete(false);
  };

  const recommit = () => {
    setLaps((prev) => [...prev, lapSeconds]);
    setLapSeconds(0);
    setCanRecommit(false);
  };

  const CHECKLIST_TITLES = new Set([
    "Coping part 1 — physical comfort",
    "Coping part 2 — low-effort activities",
  ]);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <p style={{ margin: 0, fontSize: 13, color: "#888" }}>
          Tough times never last; only tough peple last; rlrlghlelgl
        </p>
        <button onClick={() => setAdding(true)} style={btn("accent")}>
          + Add resource
        </button>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        {resources.map((r) => (
          <div
            key={r.id}
            style={{
              background: "#FFFFFF",
              border: "1px solid #E8ECE7",
              borderRadius: 20,
              overflow: "hidden",
              boxShadow: "0 6px 20px rgba(47,58,50,0.06)",
            }}
          >
            {/* Header */}
            <div
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 20px", cursor: "pointer" }}
              onClick={() => setExpanded(expanded === r.id ? null : r.id)}
            >
              {editing === r.id ? (
                <input
                  value={r.title}
                  onChange={(e) => update(r.id, "title", e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  style={{ flex: 1, fontSize: 14, fontWeight: 600, padding: "2px 6px", border: "1px solid #4f8ef7", borderRadius: 6 }}
                />
              ) : (
                <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "#111" }}>{r.title}</span>
              )}

              <div style={{ display: "flex", gap: 4 }} onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setEditing(editing === r.id ? null : r.id)} style={btn("neutral")}>
                  {editing === r.id ? "Done" : "Edit"}
                </button>
                <button onClick={() => del(r.id)} style={btn("neutral")}>Delete</button>
              </div>

              <span style={{ fontSize: 12, color: "#aaa" }}>{expanded === r.id ? "▲" : "▼"}</span>
            </div>

            {/* Body */}
            {expanded === r.id && (
              <div style={{ borderTop: "1px solid #e5e5e3", padding: "12px 14px" }}>

                {/* 4Rs block */}
                {r.title === "4Rs" && (
                  <div style={{ marginBottom: 12 }}>
                    {fourRsRunning && (
                      <div style={{ fontSize: 20, marginBottom: 10 }}>{formatTime(lapSeconds)}</div>
                    )}

                    <div style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                      {!fourRsRunning && (
                        <button onClick={startFourRs} style={btn("accent")}>▶ Start</button>
                      )}
                      {fourRsRunning && (
                        <button
                          onClick={stopFourRs}
                          style={{ fontSize: 12, padding: "8px 14px", borderRadius: 999, border: "1px solid #e5e5e3", background: "#fff", color: "#888", cursor: "pointer" }}
                        >
                          Stop / Reset
                        </button>
                      )}
                    </div>

                    {canRecommit && (
                      <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 12, background: "#F7F7F5", border: "1px solid #D9DDD8" }}>
                        <div style={{ fontSize: 13, color: "#5F8067", marginBottom: 8 }}>You've reached 15 minutes.</div>
                        <button onClick={recommit} style={btn("accent")}>Another 15 minutes</button>
                      </div>
                    )}

                    {laps.length > 0 && (
                      <div style={{ marginTop: 16 }}>
                        <div style={{ fontSize: 12, color: "#888", marginBottom: 8, fontWeight: 600 }}>Completed laps</div>
                        {laps.map((lap, i) => (
                          <div key={i} style={{ fontSize: 14, color: "#5F8067", marginBottom: 4 }}>✓ {formatTime(lap)}</div>
                        ))}
                      </div>
                    )}

                    {fourRsComplete && (
                      <div style={{ marginTop: 16, padding: "14px 18px", borderRadius: 12, background: "#EDF5EF", color: "#5F8067", textAlign: "center", fontSize: 15, lineHeight: 1.6 }}>
                        <div style={{ fontSize: 22, marginBottom: 6 }}>🌿</div>
                        <strong>You've refocused for 15 minutes.</strong>
                        <div style={{ marginTop: 6 }}>Go again if you need to.</div>
                      </div>
                    )}

                    {fourRsRunning && (
                      <div style={{ marginTop: 14, fontSize: 12, color: "#aaa" }}>
                        Total elapsed: {formatTime(totalSeconds)}
                      </div>
                    )}
                  </div>
                )}

                {/* Checklist block */}
                {CHECKLIST_TITLES.has(r.title) && (
                  <div style={{ marginBottom: 12 }}>
                    {(checklists[r.title] || []).map((item, i) => (
                      <label key={i} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginBottom: 6 }}>
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={(e) => { e.stopPropagation(); toggleChecklistItem(r.title, i); }}
                        />
                        <span style={{ textDecoration: item.done ? "line-through" : "none" }}>{item.text}</span>
                      </label>
                    ))}
                  </div>
                )}

                {/* Content */}
                {editing === r.id ? (
                  <textarea
                    value={r.content}
                    onChange={(e) => update(r.id, "content", e.target.value)}
                    rows={5}
                    style={{ width: "100%", fontSize: 14, lineHeight: 1.6, boxSizing: "border-box", resize: "vertical", border: "1px solid #ddd", borderRadius: 6, padding: 8 }}
                  />
                ) : r.content ? (
                  <div style={{ fontSize: 14, lineHeight: 1.7, color: "#444", whiteSpace: "pre-wrap" }}>{r.content}</div>
                ) : null}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add resource form */}
      {adding && (
        <div style={{ marginTop: 12, background: "#fff", border: "1px solid #4f8ef7", borderRadius: 12, padding: 14 }}>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Resource name"
            style={inputStyle}
            autoFocus
          />
          <textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Content (optional — you can add this later)"
            rows={3}
            style={{ ...inputStyle, resize: "vertical", marginTop: 8 }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button onClick={add} style={btn("accent")}>Save</button>
            <button onClick={() => { setAdding(false); setNewTitle(""); setNewContent(""); }} style={btn("neutral")}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ERPTab ───────────────────────────────────────────────────────────────────

function ERPTab() {
  const [items, setItems] = useState([]);
  const [view, setView] = useState("calendar");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: "", date: "", notes: "" });
  const [calOffset, setCalOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(null);

  const today = new Date();
  const todayYMD = toYMD(today);
  const calDate = new Date(today.getFullYear(), today.getMonth() + calOffset, 1);
  const monthLabel = calDate.toLocaleString("en-GB", { month: "long", year: "numeric" });
  const daysInMonth = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 0).getDate();
  const firstDow = (new Date(calDate.getFullYear(), calDate.getMonth(), 1).getDay() + 6) % 7;

  useEffect(() => {
    loadCollection("erp").then(setItems);
  }, []);

  const reloadItems = () => loadCollection("erp").then(setItems);

  const openAdd = (date = "") => {
    setEditingId(null);
    setForm({ title: "", date, notes: "" });
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({ title: item.title, date: item.date, notes: item.notes });
    setShowForm(true);
  };

  const saveForm = async () => {
    if (!form.title.trim()) return;
    const { addDoc, collection: col, updateDoc, doc } = await import("firebase/firestore");

    if (editingId) {
      await updateDoc(doc(db, "erp", editingId), {
        title: form.title.trim(),
        date: form.date,
        notes: form.notes.trim(),
      });
    } else {
      await addDoc(col(db, "erp"), {
        title: form.title.trim(),
        date: form.date,
        notes: form.notes.trim(),
        done: false,
        completedAt: null,
      });
    }

    await reloadItems();
    setShowForm(false);
    setEditingId(null);
  };

  const toggle = async (id) => {
    const { updateDoc, doc } = await import("firebase/firestore");
    const item = items.find((i) => i.id === id);
    await updateDoc(doc(db, "erp", id), {
      done: !item.done,
      completedAt: !item.done ? new Date().toISOString().split("T")[0] : null,
    });
    await reloadItems();
  };

  const del = async (id) => {
    const { deleteDoc, doc } = await import("firebase/firestore");
    await deleteDoc(doc(db, "erp", id));
    await reloadItems();
  };

  const itemsForDay = (ymd) => items.filter((i) => i.date === ymd);
  const done = items.filter((i) => i.done).length;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div style={{ display: "flex", gap: 4 }}>
          {["calendar", "list"].map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              style={{
                fontSize: 12,
                padding: "4px 12px",
                borderRadius: 20,
                border: "1px solid",
                borderColor: view === v ? "#4f8ef7" : "#ddd",
                background: view === v ? "#eef3fe" : "transparent",
                color: view === v ? "#2563eb" : "#666",
                cursor: "pointer",
              }}
            >
              {v === "calendar" ? "Calendar" : "List"}
            </button>
          ))}
        </div>
        <button onClick={() => openAdd()} style={btn("accent")}>+ Add exposure</button>
      </div>

      {showForm && (
        <div style={{ background: "#fff", border: "1px solid #4f8ef7", borderRadius: 12, padding: 14, marginBottom: "1rem" }}>
          <p style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "#555" }}>
            {editingId ? "Edit exposure" : "New exposure"}
          </p>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Describe the exposure…"
            style={inputStyle}
            autoFocus
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "8px 0" }}>
            <div>
              <label style={{ fontSize: 12, color: "#999", display: "block", marginBottom: 4 }}>Planned date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                style={{ ...inputStyle, fontSize: 13 }}
              />
            </div>
          </div>
          <input
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Notes (optional)"
            style={{ ...inputStyle, marginBottom: 10 }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={saveForm} style={btn("accent")}>Save</button>
            <button onClick={() => { setShowForm(false); setEditingId(null); }} style={btn("neutral")}>Cancel</button>
          </div>
        </div>
      )}

      {view === "calendar" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <button onClick={() => { setCalOffset((o) => o - 1); setSelectedDay(null); }} style={btn("neutral")}>←</button>
            <span style={{ fontSize: 14, fontWeight: 600, color: "#111" }}>{monthLabel}</span>
            <button onClick={() => { setCalOffset((o) => o + 1); setSelectedDay(null); }} style={btn("neutral")}>→</button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, marginBottom: 4 }}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} style={{ textAlign: "center", fontSize: 11, color: "#aaa", padding: "4px 0", fontWeight: 600 }}>{d}</div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
            {Array.from({ length: firstDow }).map((_, i) => <div key={"e" + i} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const ymd = `${calDate.getFullYear()}-${String(calDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayItems = itemsForDay(ymd);
              const isToday = ymd === todayYMD;
              const isSelected = ymd === selectedDay;
              return (
                <div
                  key={day}
                  onClick={() => setSelectedDay(isSelected ? null : ymd)}
                  style={{
                    minHeight: 44,
                    borderRadius: 6,
                    border: `1px solid ${isSelected ? "#4f8ef7" : isToday ? "#aaa" : "#e5e5e3"}`,
                    background: isSelected ? "#eef3fe" : isToday ? "#f9f9f7" : "#fff",
                    cursor: "pointer",
                    padding: "4px 5px",
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: isToday ? 700 : 400, color: isSelected ? "#2563eb" : "#666" }}>{day}</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 2, marginTop: 2 }}>
                    {dayItems.map((it) => (
                      <span key={it.id} style={{ fontSize: 10, color: it.done ? "#16a34a" : "#2563eb", fontWeight: 700 }}>
                        {it.done ? "✓" : "•"}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedDay ? (
            <div style={{ marginTop: 12, background: "#fff", border: "1px solid #e5e5e3", borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#555" }}>{fmtDate(selectedDay)}</p>
                <button onClick={() => openAdd(selectedDay)} style={btn("accent")}>+ Add</button>
              </div>
              {itemsForDay(selectedDay).length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "#aaa", fontStyle: "italic" }}>
                  No exposures planned — tap + Add to schedule one.
                </p>
              ) : (
                itemsForDay(selectedDay).map((item) => (
                  <ERPItem key={item.id} item={item} toggle={toggle} del={del} edit={openEdit} />
                ))
              )}
            </div>
          ) : (
            <p style={{ marginTop: 10, fontSize: 12, color: "#aaa", textAlign: "center" }}>
              Tap a day to see or add exposures.
            </p>
          )}
        </div>
      )}

      {view === "list" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: "1rem" }}>
            {[{ label: "Total", val: items.length }, { label: "Completed", val: done }, { label: "Remaining", val: items.length - done }].map((s) => (
              <div key={s.label} style={{ background: "#f9f9f7", borderRadius: 8, padding: "12px", textAlign: "center" }}>
                <p style={{ margin: "0 0 2px", fontSize: 22, fontWeight: 700, color: "#111" }}>{s.val}</p>
                <p style={{ margin: 0, fontSize: 12, color: "#aaa" }}>{s.label}</p>
              </div>
            ))}
          </div>
          {items.length === 0 && <p style={{ fontSize: 13, color: "#aaa", fontStyle: "italic" }}>No exposures yet.</p>}
          <div style={{ display: "grid", gap: 8 }}>
            {items.map((item) => (
              <ERPItem key={item.id} item={item} toggle={toggle} del={del} edit={openEdit} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ERPItem ──────────────────────────────────────────────────────────────────

function ERPItem({ item, toggle, del, edit }) {
  return (
    <div style={{ background: "#fff", border: `1px solid ${item.done ? "#86efac" : "#e5e5e3"}`, borderRadius: 10, padding: "10px 12px", marginBottom: 4 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
        <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 600, flex: 1, color: item.done ? "#aaa" : "#111", textDecoration: item.done ? "line-through" : "none", minWidth: 120 }}>
          {item.title}
        </p>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          <button
            onClick={() => toggle(item.id)}
            style={{ fontSize: 12, padding: "3px 8px", borderRadius: 6, border: "1px solid", borderColor: item.done ? "#86efac" : "#ddd", background: item.done ? "#f0fdf4" : "#f9f9f7", color: item.done ? "#16a34a" : "#666", cursor: "pointer" }}
          >
            {item.done ? "✓ Done" : "Mark done"}
          </button>
          <button onClick={() => edit(item)} style={btn("neutral")}>Edit</button>
          <button onClick={() => del(item.id)} style={btn("neutral")}>Delete</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {item.date && <span style={{ fontSize: 12, color: "#aaa" }}>{fmtDate(item.date)}</span>}
        {item.done && item.completedAt && <span style={{ fontSize: 12, color: "#16a34a" }}>Completed {fmtDate(item.completedAt)}</span>}
      </div>
      {item.notes && <p style={{ margin: "4px 0 0", fontSize: 13, color: "#555" }}>{item.notes}</p>}
    </div>
  );
}

// ─── NotesTab ─────────────────────────────────────────────────────────────────

function NotesTab() {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const taRef = useRef(null);

  useEffect(() => {
    loadCollection("notes").then(setNotes);
  }, []);

  const reloadNotes = () => loadCollection("notes").then(setNotes);

  const dump = async () => {
    if (!text.trim()) return;
    const { addDoc, collection: col } = await import("firebase/firestore");
    await addDoc(col(db, "notes"), {
      text: text.trim(),
      ts: new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    });
    await reloadNotes();
    setText("");
    taRef.current?.focus();
  };

  const del = async (id) => {
    const { deleteDoc, doc } = await import("firebase/firestore");
    await deleteDoc(doc(db, "notes", id));
    await reloadNotes();
    if (editingId === id) setEditingId(null);
  };

  const startEdit = (n) => { setEditingId(n.id); setEditText(n.text); };

  const saveEdit = async (id) => {
    const { updateDoc, doc } = await import("firebase/firestore");
    await updateDoc(doc(db, "notes", id), { text: editText });
    await reloadNotes();
    setEditingId(null);
  };

  return (
    <div>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#888" }}>Offload a thought. No structure required.</p>
      <div style={{ background: "#fff", border: "1px solid #e5e5e3", borderRadius: 12, padding: 14, marginBottom: "1.25rem" }}>
        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) dump(); }}
          placeholder="Type here…"
          rows={4}
          style={{ width: "100%", fontSize: 14, lineHeight: 1.7, resize: "vertical", border: "none", background: "transparent", color: "#111", outline: "none", boxSizing: "border-box" }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
          <button onClick={dump} style={btn("neutral")}>Save note</button>
        </div>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {notes.length === 0 && <p style={{ fontSize: 13, color: "#aaa", fontStyle: "italic" }}>Nothing here yet.</p>}
        {notes.map((n) => (
          <div key={n.id} style={{ background: "#fff", border: "1px solid #e5e5e3", borderRadius: 12, padding: "12px 14px" }}>
            {editingId === n.id ? (
              <>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={4}
                  autoFocus
                  style={{ width: "100%", fontSize: 14, lineHeight: 1.7, boxSizing: "border-box", resize: "vertical", marginBottom: 8, border: "1px solid #ddd", borderRadius: 6, padding: 8 }}
                />
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => saveEdit(n.id)} style={btn("accent")}>Save</button>
                  <button onClick={() => setEditingId(null)} style={btn("neutral")}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: "#111", whiteSpace: "pre-wrap", flex: 1 }}>{n.text}</p>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <button onClick={() => startEdit(n)} style={btn("neutral")}>Edit</button>
                    <button onClick={() => del(n.id)} style={btn("neutral")}>Delete</button>
                  </div>
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 11, color: "#bbb" }}>{n.ts}</p>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── PracticeTab ──────────────────────────────────────────────────────────────

function PracticeTab() {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [msgIndex, setMsgIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    let cancelled = false;

    const runCycle = async () => {
      while (!cancelled) {
        setFade(false);
        await new Promise((r) => setTimeout(r, 1500));
        setMsgIndex((i) => (i + 1) % MINDFULNESS_MESSAGES.length);
        await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => requestAnimationFrame(r));
        setFade(true);
        await new Promise((r) => setTimeout(r, 9000));
      }
    };

    runCycle();
    return () => { cancelled = true; };
  }, [running]);

  const reset = () => { setRunning(false); setSeconds(0); };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 40, textAlign: "center" }}>
      <div style={{ fontSize: 28, fontWeight: 500, color: "#b7c2ba", letterSpacing: 1 }}>
        {formatTime(seconds)}
      </div>

      <button
        onClick={(e) => { e.stopPropagation(); setRunning((r) => !r); }}
        style={{ width: 80, height: 80, borderRadius: "50%", border: "none", background: running ? "#E8F3EA" : "#EDF5EF", color: "#5F8067", fontSize: 28, cursor: "pointer", fontWeight: 700 }}
      >
        {running ? "⏸" : "▶"}
      </button>

      <button
        onClick={(e) => { e.stopPropagation(); reset(); }}
        style={{ marginTop: 10, fontSize: 13, border: "none", background: "transparent", color: "#888", cursor: "pointer" }}
      >
        Reset
      </button>

      <div
        style={{ marginTop: 40, minHeight: 80, fontSize: 22, fontWeight: 500, color: "#2F3A32", opacity: fade ? 1 : 0, transition: "opacity 1.5s ease", textAlign: "center", maxWidth: 360, lineHeight: 1.4 }}
      >
        {MINDFULNESS_MESSAGES[msgIndex]}
      </div>
    </div>
  );
}
