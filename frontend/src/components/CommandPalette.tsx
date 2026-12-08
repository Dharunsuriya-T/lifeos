import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { Task, Habit, Note, Goal } from "../types/lifeOs";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  habits: Habit[];
  notes: Note[];
  goals: Goal[];
}

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  category: "Navigation" | "Task" | "Habit" | "Note" | "Goal";
  action: () => void;
  icon?: string;
}

export function CommandPalette({ isOpen, onClose, tasks, habits, notes, goals }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Close on Escape, open on Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Trigger open via parent
          window.dispatchEvent(new CustomEvent("open-command-palette"));
        }
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const allItems: CommandItem[] = useMemo(() => {
    const items: CommandItem[] = [
      // Navigation
      { id: "nav-dash", title: "Go to Dashboard", category: "Navigation", icon: "📊", action: () => navigate("/dashboard") },
      { id: "nav-tasks", title: "Go to Tasks & Todos", category: "Navigation", icon: "✅", action: () => navigate("/todos") },
      { id: "nav-habits", title: "Go to Habit Tracker", category: "Navigation", icon: "⚡", action: () => navigate("/habits") },
      { id: "nav-roadmaps", title: "Go to Roadmaps", category: "Navigation", icon: "🗺️", action: () => navigate("/roadmaps") },
      { id: "nav-timetable", title: "Go to Routine Timetable", category: "Navigation", icon: "📅", action: () => navigate("/timetable") },
      { id: "nav-notes", title: "Go to Notes Notebook", category: "Navigation", icon: "📝", action: () => navigate("/notes") },
      { id: "nav-journal", title: "Go to Daily Reflections", category: "Navigation", icon: "📖", action: () => navigate("/journal") },
      { id: "nav-goals", title: "Go to Goals Workspace", category: "Navigation", icon: "🎯", action: () => navigate("/goals") },
      { id: "nav-analytics", title: "Go to Analytics Engine", category: "Navigation", icon: "📈", action: () => navigate("/analytics") },
    ];

    // Tasks
    tasks.forEach((t) => {
      items.push({
        id: `task-${t.id}`,
        title: t.title,
        subtitle: `Task • Priority: ${t.priority} • Status: ${t.status}`,
        category: "Task",
        icon: "☑️",
        action: () => navigate("/todos"),
      });
    });

    // Habits
    habits.forEach((h) => {
      items.push({
        id: `habit-${h.id}`,
        title: h.title,
        subtitle: `Habit • Category: ${h.category || "Health"} • Streak: ${h.streak}d`,
        category: "Habit",
        icon: "🔥",
        action: () => navigate("/habits"),
      });
    });

    // Notes
    notes.forEach((n) => {
      items.push({
        id: `note-${n.id}`,
        title: n.title,
        subtitle: `Note • Category: ${n.category || "General"}`,
        category: "Note",
        icon: "📄",
        action: () => navigate("/notes"),
      });
    });

    // Goals
    goals.forEach((g) => {
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        subtitle: `Goal • Progress: ${g.progressPercentage}%`,
        category: "Goal",
        icon: "🎯",
        action: () => navigate("/goals"),
      });
    });

    return items;
  }, [navigate, tasks, habits, notes, goals]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return allItems.slice(0, 12);
    const q = query.toLowerCase();
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q)
    ).slice(0, 15);
  }, [allItems, query]);

  const handleKeyDownInMenu = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === "Enter" && filteredItems.length > 0) {
      e.preventDefault();
      const selected = filteredItems[selectedIndex];
      if (selected) {
        selected.action();
        onClose();
      }
    }
  };

  if (!isOpen) return null;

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
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "12vh",
      }}
      onClick={onClose}
    >
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        style={{
          width: "580px",
          maxWidth: "92vw",
          padding: 0,
          overflow: "hidden",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
          border: "1px solid var(--surface-border)",
          backgroundColor: "var(--surface)",
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDownInMenu}
      >
        {/* Search Header */}
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--surface-border)", display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "18px", color: "var(--text-muted)" }}>🔍</span>
          <input
            type="text"
            placeholder="Type a command, task, habit, or page..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            autoFocus
            style={{
              width: "100%",
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: "15px",
              fontWeight: "500",
              color: "var(--text)",
            }}
          />
          <kbd style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", backgroundColor: "var(--surface-border)", color: "var(--text-muted)", fontWeight: "600" }}>ESC</kbd>
        </div>

        {/* Results List */}
        <div style={{ maxHeight: "380px", overflowY: "auto", padding: "8px" }}>
          {filteredItems.length === 0 ? (
            <div style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
              No matching items or commands found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    border: "none",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    cursor: "pointer",
                    backgroundColor: isSelected ? "var(--primary-light)" : "transparent",
                    borderLeft: isSelected ? "3px solid var(--primary)" : "3px solid transparent",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                >
                  <span style={{ fontSize: "16px" }}>{item.icon || "📌"}</span>
                  <div style={{ flexGrow: 1, overflow: "hidden" }}>
                    <div style={{ fontSize: "14px", fontWeight: "600", color: "var(--text)" }}>{item.title}</div>
                    {item.subtitle && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>{item.subtitle}</div>
                    )}
                  </div>
                  <span style={{ fontSize: "10px", fontWeight: "700", padding: "2px 8px", borderRadius: "10px", backgroundColor: "var(--surface-border)", color: "var(--text-muted)" }}>
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts info */}
        <div style={{ padding: "10px 16px", borderTop: "1px solid var(--surface-border)", backgroundColor: "var(--bg)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--text-muted)" }}>
          <div style={{ display: "flex", gap: "12px" }}>
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>Esc Close</span>
          </div>
          <span style={{ fontWeight: "600" }}>Crow Command Palette</span>
        </div>
      </div>
    </div>
  );
}
