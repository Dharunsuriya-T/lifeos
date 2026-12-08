import { useState, useMemo, useEffect } from "react";
import type { Habit, HabitLog, HabitFrequency } from "../types/lifeOs";
import { getLocalDateStr } from "../utils/calculators";
import { useFeedback } from "../hooks/useFeedback";

interface Props {
  habits: Habit[];
  habitLogs: HabitLog[];
  saveHabit: (habit: Habit, logs?: HabitLog[]) => void;
  deleteHabit: (type: "habits", id: string) => void;
}

const DEFAULT_CATEGORIES = ["Health", "Productivity", "Fitness", "Learning", "Personal"];

export function HabitsTab({ habits, habitLogs, saveHabit, deleteHabit }: Props) {
  const { showConfirm } = useFeedback();
  const [showModal, setShowModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [titleError, setTitleError] = useState("");

  // Category filter state
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<HabitFrequency>("DAILY");
  const [category, setCategory] = useState<string>("Health");
  const [customCategoryInput, setCustomCategoryInput] = useState("");
  const [showCustomCategoryInput, setShowCustomCategoryInput] = useState(false);

  // Custom categories list stored in localStorage
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("crow_habit_categories") || "[]");
    } catch {
      return [];
    }
  });

  const availableCategories = useMemo(() => {
    const combined = Array.from(new Set([...DEFAULT_CATEGORIES, ...customCategories]));
    habits.forEach((h) => {
      if (h.category && !combined.includes(h.category)) {
        combined.push(h.category);
      }
    });
    return combined;
  }, [customCategories, habits]);

  // Generate last 7 calendar days up to today
  const last7Days = useMemo(() => {
    const list: Date[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      list.push(d);
    }
    return list;
  }, []);

  const todayStr = getLocalDateStr();

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  const handleOpenAdd = () => {
    setEditingHabit(null);
    setTitle("");
    setTitleError("");
    setDescription("");
    setFrequency("DAILY");
    setCategory(availableCategories[0] || "Health");
    setShowCustomCategoryInput(false);
    setCustomCategoryInput("");
    setShowModal(true);
  };

  const handleOpenEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setTitleError("");
    setDescription((habit.description || "").replace(/\[Linked Node: [a-f0-9-]+\]\s*/g, '').trim());
    setFrequency(habit.frequency);
    setCategory(habit.category || "Health");
    setShowCustomCategoryInput(false);
    setCustomCategoryInput("");
    setShowModal(true);
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCategoryInput.trim();
    if (!trimmed) return;
    if (!customCategories.includes(trimmed)) {
      const updated = [...customCategories, trimmed];
      setCustomCategories(updated);
      localStorage.setItem("crow_habit_categories", JSON.stringify(updated));
    }
    setCategory(trimmed);
    setShowCustomCategoryInput(false);
    setCustomCategoryInput("");
  };

  const handleSave = () => {
    if (!title.trim()) {
      setTitleError("Please enter a habit title.");
      return;
    }

    let finalCategory = category;
    if (showCustomCategoryInput && customCategoryInput.trim()) {
      finalCategory = customCategoryInput.trim();
      if (!customCategories.includes(finalCategory)) {
        const updated = [...customCategories, finalCategory];
        setCustomCategories(updated);
        localStorage.setItem("crow_habit_categories", JSON.stringify(updated));
      }
    }

    // Preserve existing Linked Node metadata
    let finalDescription = description;
    if (editingHabit?.description) {
      const match = editingHabit.description.match(/\[Linked Node: [a-f0-9-]+\]/);
      if (match) {
        finalDescription = `${description}\n${match[0]}`.trim();
      }
    }

    const habitData: Habit = {
      id: editingHabit?.id || crypto.randomUUID(),
      title: title.trim(),
      description: finalDescription,
      frequency,
      category: finalCategory,
      streak: editingHabit?.streak || 0,
      createdAt: editingHabit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveHabit(habitData);
    setShowModal(false);
  };

  const isHabitCompletedOnDate = (habitId: string, date: Date) => {
    const dateStr = getLocalDateStr(date);
    return habitLogs.some((l) => l.habitId === habitId && l.completedDate === dateStr && l.isCompleted);
  };

  const toggleHabitOnDate = (habit: Habit, date: Date) => {
    const dateStr = getLocalDateStr(date);

    // Prevent toggling future dates
    if (dateStr > todayStr) return;

    const existingLog = habitLogs.find((l) => l.habitId === habit.id && l.completedDate === dateStr);
    
    const isCompleted = existingLog ? !existingLog.isCompleted : true;
    const logData: HabitLog = {
      id: existingLog?.id || crypto.randomUUID(),
      habitId: habit.id,
      completedDate: dateStr,
      isCompleted,
      createdAt: existingLog?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveHabit(habit, [logData]);
  };

  const filteredHabits = useMemo(() => {
    if (selectedCategoryFilter === "ALL") return habits;
    return habits.filter((h) => (h.category || "Health") === selectedCategoryFilter);
  }, [habits, selectedCategoryFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div className="header-row">
        <div className="title-section">
          <h1>Habits System</h1>
          <p>Configure daily behaviors, check off completions against real calendar dates, and build momentum streaks.</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenAdd}>
          + New Habit
        </button>
      </div>

      {/* Category Filter Bar */}
      {habits.length > 0 && (
        <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "4px", flexWrap: "wrap" }}>
          <button
            className={`btn ${selectedCategoryFilter === "ALL" ? "btn-primary" : "btn-secondary"}`}
            style={{ padding: "6px 14px", fontSize: "12px", borderRadius: "20px" }}
            onClick={() => setSelectedCategoryFilter("ALL")}
          >
            All Categories ({habits.length})
          </button>
          {availableCategories.map((cat) => {
            const count = habits.filter((h) => (h.category || "Health") === cat).length;
            if (count === 0 && selectedCategoryFilter !== cat) return null;
            return (
              <button
                key={cat}
                className={`btn ${selectedCategoryFilter === cat ? "btn-primary" : "btn-secondary"}`}
                style={{ padding: "6px 14px", fontSize: "12px", borderRadius: "20px" }}
                onClick={() => setSelectedCategoryFilter(cat)}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Habits Checklist Grid */}
      {filteredHabits.length === 0 ? (
        <div className="card" style={{ padding: "80px 0", textAlign: "center", color: "var(--text-muted)" }}>
          <span style={{ fontSize: "40px" }}>⚡</span>
          <h3 style={{ marginTop: "16px" }}>
            {habits.length === 0 ? "No habits tracked yet" : `No habits in "${selectedCategoryFilter}" category`}
          </h3>
          <p style={{ margin: "8px 0 20px" }}>
            {habits.length === 0
              ? "Add simple recurring habits to automate your personal transformation routines."
              : "Create a new habit or select another category filter."}
          </p>
          <button className="btn btn-primary" onClick={handleOpenAdd}>
            Create Habit
          </button>
        </div>
      ) : (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div className="habit-grid-container">
            {/* Header dates label showing exact weekday + calendar date */}
            <div className="habit-row" style={{ borderBottom: "2px solid var(--surface-border)", fontWeight: "600", color: "var(--text-muted)", fontSize: "12px" }}>
              <span style={{ flexGrow: 1 }}>Habit Routines</span>
              <div className="habit-week-completion" style={{ display: "flex", gap: "6px" }}>
                {last7Days.map((d, i) => {
                  const dStr = getLocalDateStr(d);
                  const isToday = dStr === todayStr;
                  const weekday = d.toLocaleDateString(undefined, { weekday: "short" });
                  const dayNum = d.getDate();
                  return (
                    <div
                      key={i}
                      style={{
                        width: "44px",
                        textAlign: "center",
                        fontSize: "11px",
                        lineHeight: "1.2",
                        padding: "4px 2px",
                        borderRadius: "6px",
                        backgroundColor: isToday ? "rgba(99, 102, 241, 0.12)" : "transparent",
                        border: isToday ? "1px solid var(--primary)" : "1px solid transparent",
                        color: isToday ? "var(--primary)" : "var(--text-muted)",
                        fontWeight: isToday ? "700" : "500",
                      }}
                      title={d.toLocaleDateString(undefined, { dateStyle: "full" })}
                    >
                      <div style={{ fontSize: "10px", textTransform: "uppercase" }}>{weekday}</div>
                      <div style={{ fontSize: "13px", fontWeight: "700" }}>{dayNum}</div>
                      {isToday && <div style={{ fontSize: "8px", fontWeight: "800", color: "var(--primary)" }}>TODAY</div>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Habit Rows */}
            {filteredHabits.map((habit) => (
              <div key={habit.id} className="habit-row">
                <div className="habit-info" style={{ flexGrow: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: "700", fontSize: "16px" }}>{habit.title}</span>
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: "700",
                        padding: "2px 8px",
                        borderRadius: "12px",
                        backgroundColor: "rgba(99, 102, 241, 0.1)",
                        color: "var(--primary)",
                        border: "1px solid rgba(99, 102, 241, 0.2)",
                        textTransform: "uppercase",
                      }}
                    >
                      {habit.category || "Health"}
                    </span>
                    <span style={{ fontSize: "12px", color: "var(--accent)", fontWeight: "600" }}>
                      🔥 {habit.streak} day streak
                    </span>
                  </div>
                  {habit.description && (
                    <span style={{ fontSize: "12px", color: "var(--text-muted)", display: "block", marginTop: "2px" }}>
                      {habit.description.replace(/\[Linked Node: [a-f0-9-]+\]\s*/g, '').trim()}
                    </span>
                  )}
                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button style={{ border: "none", background: "none", color: "var(--primary)", fontSize: "11px", fontWeight: "600", cursor: "pointer", padding: 0 }} onClick={() => handleOpenEdit(habit)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      style={{ border: "none", background: "none", color: "var(--danger)", fontSize: "11px", fontWeight: "600", cursor: "pointer", padding: 0 }}
                      onClick={() => showConfirm(`Remove habit "${habit.title}"?`, () => deleteHabit("habits", habit.id))}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="habit-week-completion" style={{ display: "flex", gap: "6px" }}>
                  {last7Days.map((date, index) => {
                    const completed = isHabitCompletedOnDate(habit.id, date);
                    const dStr = getLocalDateStr(date);
                    const isFuture = dStr > todayStr;
                    const isToday = dStr === todayStr;

                    return (
                      <button
                        key={index}
                        className={`habit-day-box ${completed ? "completed" : ""}`}
                        style={{
                          width: "44px",
                          height: "38px",
                          opacity: isFuture ? 0.3 : 1,
                          cursor: isFuture ? "not-allowed" : "pointer",
                          border: isToday && !completed ? "2px dashed var(--primary)" : undefined,
                        }}
                        disabled={isFuture}
                        title={`${date.toLocaleDateString(undefined, { dateStyle: "medium" })}: ${completed ? "Completed" : "Not completed"}`}
                        onClick={() => toggleHabitOnDate(habit, date)}
                      >
                        {completed ? "✓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={editingHabit ? "Edit Habit" : "Create Habit"}
            style={{ maxWidth: "480px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>{editingHabit ? "Edit Habit" : "Create Habit"}</h2>
              <button
                type="button"
                className="btn btn-secondary"
                aria-label="Close"
                style={{ padding: "4px 8px" }}
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600" }}>Habit Title *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Morning 20-min Jog, Read 15 pages"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError) setTitleError("");
                  }}
                />
                {titleError && (
                  <span style={{ fontSize: "12px", color: "var(--danger)", fontWeight: "600" }}>{titleError}</span>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600" }}>Category *</label>
                {!showCustomCategoryInput ? (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <select
                      className="select"
                      style={{ flexGrow: 1 }}
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === "__NEW__") {
                          setShowCustomCategoryInput(true);
                        } else {
                          setCategory(e.target.value);
                        }
                      }}
                    >
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__NEW__">+ Add Custom Category...</option>
                    </select>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      className="input"
                      style={{ flexGrow: 1 }}
                      placeholder="Enter new category name..."
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                    />
                    <button className="btn btn-primary" style={{ padding: "6px 12px", fontSize: "12px" }} onClick={handleAddCustomCategory}>
                      Add
                    </button>
                    <button className="btn btn-secondary" style={{ padding: "6px 10px", fontSize: "12px" }} onClick={() => setShowCustomCategoryInput(false)}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600" }}>Description</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Write instructions on how to complete this habit..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600" }}>Frequency</label>
                <select className="select" value={frequency} onChange={(e) => setFrequency(e.target.value as HabitFrequency)}>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSave}>
                Save Habit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
