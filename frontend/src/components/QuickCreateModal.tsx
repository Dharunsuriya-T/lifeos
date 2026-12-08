import React, { useState, useEffect } from "react";
import type { Task, Habit, Note, Goal, TaskPriority } from "../types/lifeOs";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  saveTask: (task: Task) => void;
  saveHabit: (habit: Habit) => void;
  saveNote: (note: Note) => void;
  saveGoal: (goal: Goal) => void;
  showToast: (msg: string, type: "success" | "error") => void;
}

type EntityType = "task" | "habit" | "note" | "goal";

export function QuickCreateModal({
  isOpen,
  onClose,
  saveTask,
  saveHabit,
  saveNote,
  saveGoal,
  showToast,
}: Props) {
  const [entityType, setEntityType] = useState<EntityType>("task");
  
  // Task fields
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("MEDIUM");
  const [taskDueDate, setTaskDueDate] = useState("");

  // Habit fields
  const [habitTitle, setHabitTitle] = useState("");
  const [habitCategory, setHabitCategory] = useState("Health");

  // Note fields
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] = useState("General");
  const [noteContent, setNoteContent] = useState("");

  // Goal fields
  const [goalTitle, setGoalTitle] = useState("");
  const [goalMotivation, setGoalMotivation] = useState("");
  const [goalTargetDate, setGoalTargetDate] = useState("");

  // Keyboard shortcut Ctrl+N / Cmd+N listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("open-quick-create"));
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const id = Date.now().toString();

    if (entityType === "task") {
      if (!taskTitle.trim()) {
        showToast("Please enter a task title", "error");
        return;
      }
      saveTask({
        id,
        title: taskTitle.trim(),
        description: "",
        priority: taskPriority,
        status: "TODO",
        dueDate: taskDueDate || undefined,
        isRecurring: false,
        estimatedTime: 30,
        actualTime: 0,
        lifeArea: "General",
        createdAt: now,
        updatedAt: now,
      });
      showToast(`Task "${taskTitle.trim()}" created successfully!`, "success");
    } else if (entityType === "habit") {
      if (!habitTitle.trim()) {
        showToast("Please enter a habit title", "error");
        return;
      }
      saveHabit({
        id,
        title: habitTitle.trim(),
        description: "",
        frequency: "DAILY",
        streak: 0,
        category: habitCategory,
        createdAt: now,
        updatedAt: now,
      });
      showToast(`Habit "${habitTitle.trim()}" created successfully!`, "success");
    } else if (entityType === "note") {
      if (!noteTitle.trim()) {
        showToast("Please enter a note title", "error");
        return;
      }
      saveNote({
        id,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        category: noteCategory,
        isArchived: false,
        isPinned: false,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      });
      showToast(`Note "${noteTitle.trim()}" created successfully!`, "success");
    } else if (entityType === "goal") {
      if (!goalTitle.trim()) {
        showToast("Please enter a goal title", "error");
        return;
      }
      saveGoal({
        id,
        title: goalTitle.trim(),
        description: "",
        priority: "MEDIUM",
        status: "IN_PROGRESS",
        progressPercentage: 0,
        targetDate: goalTargetDate || undefined,
        lifeArea: "General",
        motivation: goalMotivation.trim(),
        createdAt: now,
        updatedAt: now,
      });
      showToast(`Goal "${goalTitle.trim()}" created successfully!`, "success");
    }

    // Reset fields & close
    setTaskTitle("");
    setHabitTitle("");
    setNoteTitle("");
    setNoteContent("");
    setGoalTitle("");
    setGoalMotivation("");
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.65)",
        backdropFilter: "blur(6px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label="Quick Create"
        style={{
          width: "520px",
          maxWidth: "94vw",
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          padding: "24px",
          borderRadius: "16px",
          backgroundColor: "var(--surface)",
          border: "1px solid var(--surface-border)",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "20px" }}>⚡</span>
            <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "700" }}>Quick Create</h3>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            aria-label="Close"
            onClick={onClose}
            style={{ padding: "4px 10px", fontSize: "12px", border: "none", background: "transparent" }}
          >
            ✕
          </button>
        </div>

        {/* Type Selector Tabs */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "20px", padding: "4px", background: "var(--bg)", borderRadius: "10px", border: "1px solid var(--surface-border)" }}>
          {[
            { type: "task" as EntityType, label: "Task", icon: "✅" },
            { type: "habit" as EntityType, label: "Habit", icon: "⚡" },
            { type: "note" as EntityType, label: "Note", icon: "📝" },
            { type: "goal" as EntityType, label: "Goal", icon: "🎯" },
          ].map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => setEntityType(item.type)}
              style={{
                flex: "1 1 70px",
                padding: "8px 8px",
                border: "none",
                borderRadius: "8px",
                background: entityType === item.type ? "var(--surface)" : "transparent",
                color: entityType === item.type ? "var(--text)" : "var(--text-muted)",
                fontWeight: entityType === item.type ? "700" : "500",
                fontSize: "13px",
                cursor: "pointer",
                boxShadow: entityType === item.type ? "0 2px 4px rgba(0,0,0,0.1)" : "none",
                transition: "all 0.15s ease",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
              }}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Dynamic Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {entityType === "task" && (
            <>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Task Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Complete sprint deliverables"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  autoFocus
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
              <div style={{ display: "flex", gap: "12px" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid var(--surface-border)",
                      backgroundColor: "var(--bg)",
                      color: "var(--text)",
                      fontSize: "14px",
                    }}
                  >
                    <option value="HIGH">🔥 High</option>
                    <option value="MEDIUM">⚡ Medium</option>
                    <option value="LOW">🔹 Low</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid var(--surface-border)",
                      backgroundColor: "var(--bg)",
                      color: "var(--text)",
                      fontSize: "14px",
                    }}
                  />
                </div>
              </div>
            </>
          )}

          {entityType === "habit" && (
            <>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Habit Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Read 20 pages of a book"
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  autoFocus
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Category
                </label>
                <select
                  value={habitCategory}
                  onChange={(e) => setHabitCategory(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                >
                  <option value="Health">💪 Health & Fitness</option>
                  <option value="Productivity">⚡ Productivity</option>
                  <option value="Mindset">🧠 Mindset & Focus</option>
                  <option value="Learning">📖 Learning & Growth</option>
                  <option value="Finance">💰 Finance & Money</option>
                  <option value="General">📌 General</option>
                </select>
              </div>
            </>
          )}

          {entityType === "note" && (
            <>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Note Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Key Takeaways from Article"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  autoFocus
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Category
                </label>
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                >
                  <option value="Work">💼 Work</option>
                  <option value="Personal">🏡 Personal</option>
                  <option value="Study">📚 Study</option>
                  <option value="Ideas">💡 Ideas</option>
                  <option value="General">📝 General</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Content
                </label>
                <textarea
                  placeholder="Write your note thoughts or ideas here..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  rows={4}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                    resize: "vertical",
                  }}
                />
              </div>
            </>
          )}

          {entityType === "goal" && (
            <>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Goal Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Master Full Stack System Architecture"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  autoFocus
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Core Motivation
                </label>
                <input
                  type="text"
                  placeholder="Why is this goal critical to your personal trajectory?"
                  value={goalMotivation}
                  onChange={(e) => setGoalMotivation(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Target Date
                </label>
                <input
                  type="date"
                  value={goalTargetDate}
                  onChange={(e) => setGoalTargetDate(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--surface-border)",
                    backgroundColor: "var(--bg)",
                    color: "var(--text)",
                    fontSize: "14px",
                  }}
                />
              </div>
            </>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ padding: "10px 20px" }}>
              Save {entityType.charAt(0).toUpperCase() + entityType.slice(1)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
