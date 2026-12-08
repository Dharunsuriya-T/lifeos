import { useState, useMemo, useEffect } from "react";
import type { Task, TaskPriority, TaskStatus, Goal, Project, RoadmapNode } from "../types/lifeOs";
import { toIsoTimestamp } from "../utils/dateUtils";
import { useFeedback } from "../hooks/useFeedback";

interface Props {
  tasks: Task[];
  goals: Goal[];
  projects: Project[];
  roadmapNodes: RoadmapNode[];
  saveTask: (task: Task) => void;
  deleteTask: (type: "tasks", id: string) => void;
}

export function TasksTab({ tasks, goals, projects, roadmapNodes, saveTask, deleteTask }: Props) {
  const { showConfirm } = useFeedback();
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formTab, setFormTab] = useState<"basic" | "advanced">("basic");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | TaskPriority>("ALL");
  const [lifeAreaFilter, setLifeAreaFilter] = useState<string>("ALL");
  const [titleError, setTitleError] = useState("");

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [dueDate, setDueDate] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState("DAILY");
  const [estimatedTime, setEstimatedTime] = useState(0);
  const [actualTime, setActualTime] = useState(0);
  const [lifeArea, setLifeArea] = useState("Personal Development");
  const [goalId, setGoalId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [roadmapNodeId, setRoadmapNodeId] = useState("");

  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("lifeos_custom_categories") || "[]");
    } catch {
      return [];
    }
  });

  const lifeAreas = useMemo(() => {
    const defaultAreas = ["Personal Development", "Career", "Health & Fitness", "Finance", "Learning", "Relationships"];
    const taskAreas = tasks.map((t) => t.lifeArea || "").filter((a) => a.trim() !== "");
    const merged = Array.from(new Set([...defaultAreas, ...customCategories, ...taskAreas]));
    return merged;
  }, [tasks, customCategories]);

  const [dueTime, setDueTime] = useState("12:00");

  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [categoryError, setCategoryError] = useState("");

  const handleSaveCategory = () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) {
      setCategoryError("Name cannot be empty");
      return;
    }
    if (trimmed.length > 20) {
      setCategoryError("Max 20 characters");
      return;
    }
    if (lifeAreas.some(a => a.toLowerCase() === trimmed.toLowerCase())) {
      setCategoryError("Category already exists");
      return;
    }

    const updated = [...customCategories, trimmed];
    setCustomCategories(updated);
    localStorage.setItem("lifeos_custom_categories", JSON.stringify(updated));
    setLifeArea(trimmed);
    setNewCategoryInput("");
    setIsAddingCategory(false);
    setCategoryError("");
  };

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  const handleOpenAdd = () => {
    setEditingTask(null);
    setTitle("");
    setTitleError("");
    setDescription("");
    setPriority("MEDIUM");
    setStatus("TODO");
    setDueDate("");
    setDueTime("12:00");
    setIsRecurring(false);
    setRecurrencePattern("DAILY");
    setEstimatedTime(0);
    setActualTime(0);
    setLifeArea("Personal Development");
    setGoalId("");
    setProjectId("");
    setRoadmapNodeId("");
    setFormTab("basic");
    setShowModal(true);
  };

  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setTitleError("");
    setDescription(task.description || "");
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(task.dueDate ? task.dueDate.split("T")[0] : "");
    setDueTime(task.dueDate && task.dueDate.split("T").length > 1 ? task.dueDate.split("T")[1].slice(0, 5) : "12:00");
    setIsRecurring(task.isRecurring);
    setRecurrencePattern(task.recurrencePattern || "DAILY");
    setEstimatedTime(task.estimatedTime);
    setActualTime(task.actualTime);
    setLifeArea(task.lifeArea || "Personal Development");
    setGoalId(task.goalId || "");
    setProjectId(task.projectId || "");
    setRoadmapNodeId(task.roadmapNodeId || "");
    setFormTab("basic");
    setShowModal(true);
  };

  const handleSave = () => {
    if (!title.trim()) {
      setFormTab("basic");
      setTitleError("Please enter a task title.");
      return;
    }

    const taskData: Task = {
      id: editingTask?.id || crypto.randomUUID(),
      title,
      description,
      priority,
      status,
      dueDate: dueDate ? toIsoTimestamp(`${dueDate}T${dueTime || "12:00"}:00`) : undefined,
      isRecurring,
      recurrencePattern: isRecurring ? recurrencePattern : undefined,
      estimatedTime,
      actualTime,
      lifeArea,
      goalId: goalId || undefined,
      projectId: projectId || undefined,
      roadmapNodeId: roadmapNodeId || undefined,
      createdAt: editingTask?.createdAt,
    };

    saveTask(taskData);
    setShowModal(false);
  };

  const moveTask = (task: Task, targetStatus: TaskStatus) => {
    saveTask({
      ...task,
      status: targetStatus,
    });
  };

  const filterTasks = (colStatus: TaskStatus) => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.status !== colStatus) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (lifeAreaFilter !== "ALL" && (t.lifeArea || "Personal Development") !== lifeAreaFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !(t.description || "").toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const columns: { label: string; status: TaskStatus; style: React.CSSProperties }[] = [
    { label: "To Do", status: "TODO", style: { borderTop: "3px solid var(--text-muted)" } },
    { label: "In Progress", status: "IN_PROGRESS", style: { borderTop: "3px solid var(--primary)" } },
  ];

  const getRecentCompletedTasks = () => {
    const now = new Date().getTime();
    return tasks.filter((t) => {
      if (t.status !== "DONE") return false;
      const refDateStr = t.updatedAt || t.createdAt || new Date().toISOString();
      const compTime = new Date(refDateStr).getTime();
      return (now - compTime) < 24 * 60 * 60 * 1000;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div className="header-row">
        <div className="title-section">
          <h1>Execution Layer (Tasks)</h1>
          <p>Execute daily priorities, schedule subtasks, track time metrics, and resolve goal steps.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleOpenAdd}>
          + Create Task
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="text"
          className="input"
          placeholder="Search tasks by title or description..."
          aria-label="Search tasks"
          style={{ flex: "1 1 220px", maxWidth: "360px", padding: "8px 12px", fontSize: "13px" }}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <select
          className="select"
          aria-label="Filter by priority"
          style={{ width: "auto", minWidth: "130px", padding: "8px 12px", fontSize: "13px" }}
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as "ALL" | TaskPriority)}
        >
          <option value="ALL">All Priorities</option>
          <option value="HIGH">High Priority</option>
          <option value="MEDIUM">Medium Priority</option>
          <option value="LOW">Low Priority</option>
        </select>
        <select
          className="select"
          aria-label="Filter by life area"
          style={{ width: "auto", minWidth: "150px", padding: "8px 12px", fontSize: "13px" }}
          value={lifeAreaFilter}
          onChange={(e) => setLifeAreaFilter(e.target.value)}
        >
          <option value="ALL">All Areas</option>
          {lifeAreas.map((area) => (
            <option key={area} value={area}>{area}</option>
          ))}
        </select>
        {(searchQuery || priorityFilter !== "ALL" || lifeAreaFilter !== "ALL") && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: "8px 12px", fontSize: "12px" }}
            onClick={() => {
              setSearchQuery("");
              setPriorityFilter("ALL");
              setLifeAreaFilter("ALL");
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Kanban Board */}
      <div className="kanban-board">
        {columns.map((col) => {
          const colTasks = filterTasks(col.status);
          return (
            <div key={col.status} className="kanban-column" style={col.style}>
              <div className="column-header">
                <span className="column-title">{col.label}</span>
                <span className="column-count">{colTasks.length}</span>
              </div>

              {colTasks.length === 0 ? (
                <div style={{ padding: "30px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  No tasks here
                </div>
              ) : (
                colTasks.map((task) => (
                  <div key={task.id} className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="tag" style={{ fontSize: "9px", padding: "2px 6px" }}>{task.lifeArea}</span>
                      
                      {/* Explicit Status Controls */}
                      <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                        {task.status !== "TODO" && (
                          <button
                            className="btn btn-secondary"
                            style={{ padding: "2px 6px", fontSize: "10px", fontWeight: "600" }}
                            onClick={() => moveTask(task, "TODO")}
                            title="Set status to To Do"
                          >
                            To Do
                          </button>
                        )}
                        <button
                          className={`btn ${task.status === "IN_PROGRESS" ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "2px 8px", fontSize: "10px", fontWeight: "600" }}
                          onClick={() => moveTask(task, "IN_PROGRESS")}
                          title="Set status to In Progress"
                        >
                          {task.status === "IN_PROGRESS" ? "✓ In Progress" : "In Progress"}
                        </button>
                        <button
                          className={`btn ${task.status === "DONE" ? "btn-primary" : "btn-secondary"}`}
                          style={{
                            padding: "2px 8px",
                            fontSize: "10px",
                            fontWeight: "600",
                            backgroundColor: task.status === "DONE" ? "var(--success)" : undefined,
                            borderColor: task.status === "DONE" ? "var(--success)" : undefined,
                            color: task.status === "DONE" ? "#fff" : undefined,
                          }}
                          onClick={() => moveTask(task, "DONE")}
                          title="Set status to Completed"
                        >
                          {task.status === "DONE" ? "✓ Completed" : "Completed"}
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                      <h4
                        style={{
                          fontSize: "15px",
                          margin: 0,
                          cursor: "pointer",
                          textDecoration: task.status === "DONE" ? "line-through" : "none",
                          color: task.status === "DONE" ? "var(--text-muted)" : "var(--text)",
                          flexGrow: 1,
                        }}
                        onClick={() => handleOpenEdit(task)}
                      >
                        {task.title}
                      </h4>
                    </div>

                    {task.description && (
                      <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: 0 }}>
                        {task.description.slice(0, 80)}
                        {task.description.length > 80 ? "..." : ""}
                      </p>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                      {task.dueDate && (
                        <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                      )}
                      <span>Est: {task.estimatedTime}m</span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--surface-border)", paddingTop: "8px", marginTop: "4px" }}>
                      <button className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => handleOpenEdit(task)}>
                        Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: "4px 8px", fontSize: "11px", background: "transparent", color: "var(--danger)" }}
                        onClick={() => showConfirm(`Delete task "${task.title}"?`, () => deleteTask("tasks", task.id))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>

      {/* Completed Tasks (Last 24 Hours) Section */}
      <div className="card" style={{ padding: "24px", marginTop: "12px", border: "1px solid rgba(16, 185, 129, 0.2)", display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--surface-border)", paddingBottom: "12px" }}>
          <h3 style={{ fontSize: "16px", fontWeight: "700", display: "flex", alignItems: "center", gap: "8px", margin: 0 }}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>Completed Tasks (Last 24 Hours)</span>
          </h3>
          <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: "600" }}>
            {getRecentCompletedTasks().length} completed
          </span>
        </div>

        {getRecentCompletedTasks().length === 0 ? (
          <div style={{ padding: "20px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px", fontStyle: "italic" }}>
            No tasks completed in the last 24 hours.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "16px" }}>
            {getRecentCompletedTasks().map((task) => (
              <div key={task.id} style={{ padding: "14px", border: "1px solid var(--surface-border)", borderRadius: "var(--border-radius-sm)", backgroundColor: "var(--bg)", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="tag" style={{ fontSize: "9px", padding: "2px 6px" }}>{task.lifeArea}</span>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                    Completed: {task.updatedAt ? new Date(task.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Recently"}
                  </span>
                </div>
                
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="checkbox"
                    checked={true}
                    onChange={() => moveTask(task, "TODO")}
                    style={{ cursor: "pointer", width: "16px", height: "16px", flexShrink: 0 }}
                  />
                  <h4 style={{ fontSize: "14px", margin: 0, textDecoration: "line-through", color: "var(--text-muted)", cursor: "pointer", flexGrow: 1 }} onClick={() => handleOpenEdit(task)}>
                    {task.title}
                  </h4>
                </div>

                {task.description && (
                  <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: 0 }}>
                    {task.description.slice(0, 50)}{task.description.length > 50 ? "..." : ""}
                  </p>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--surface-border)", paddingTop: "8px", marginTop: "4px" }}>
                  <button className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => handleOpenEdit(task)}>
                    Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: "4px 8px", fontSize: "11px", background: "transparent", color: "var(--danger)" }}
                    onClick={() => showConfirm(`Delete task "${task.title}"?`, () => deleteTask("tasks", task.id))}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={editingTask ? "Edit Task" : "Create Task"}
            style={{ width: "550px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>{editingTask ? "Edit Task" : "Create Task"}</h2>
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
            <div className="modal-body">
              <div style={{ display: "flex", borderBottom: "1px solid var(--surface-border)", marginBottom: "16px", gap: "16px" }}>
                <button 
                  type="button"
                  className="btn" 
                  style={{ 
                    borderRadius: "0", 
                    border: "none", 
                    borderBottom: formTab === "basic" ? "2px solid var(--primary)" : "none", 
                    backgroundColor: "transparent",
                    color: formTab === "basic" ? "var(--primary)" : "var(--text-muted)",
                    padding: "8px 0",
                    fontWeight: formTab === "basic" ? "700" : "500",
                    fontSize: "13px"
                  }}
                  onClick={() => setFormTab("basic")}
                >
                  Basic Details
                </button>
                <button 
                  type="button"
                  className="btn" 
                  style={{ 
                    borderRadius: "0", 
                    border: "none", 
                    borderBottom: formTab === "advanced" ? "2px solid var(--primary)" : "none", 
                    backgroundColor: "transparent",
                    color: formTab === "advanced" ? "var(--primary)" : "var(--text-muted)",
                    padding: "8px 0",
                    fontWeight: formTab === "advanced" ? "700" : "500",
                    fontSize: "13px"
                  }}
                  onClick={() => setFormTab("advanced")}
                >
                  Advanced Settings
                </button>
              </div>

              {formTab === "basic" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "13px", fontWeight: "600" }}>Task Title *</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. Implement JWT Filters"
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
                    <label style={{ fontSize: "13px", fontWeight: "600" }}>Description</label>
                    <textarea
                      className="textarea"
                      rows={2}
                      placeholder="Write clear instructions for this task..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  <div className="grid-cols-2" style={{ gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Life Area / Category</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", width: "100%" }}>
                        {!isAddingCategory ? (
                          <>
                            <select className="select" style={{ flexGrow: 1 }} value={lifeArea} onChange={(e) => setLifeArea(e.target.value)}>
                              {lifeAreas.map((area) => (
                                <option key={area} value={area}>
                                  {area}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: "4px 8px", fontSize: "12px", height: "34px" }}
                              onClick={() => {
                                setIsAddingCategory(true);
                                setCategoryError("");
                              }}
                            >
                              + Custom
                            </button>
                          </>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
                            <div style={{ display: "flex", gap: "4px", alignItems: "center", width: "100%" }}>
                              <input
                                type="text"
                                className="input"
                                placeholder="New category..."
                                style={{ flexGrow: 1, padding: "6px 10px", fontSize: "13px", height: "34px" }}
                                value={newCategoryInput}
                                onChange={(e) => {
                                  setNewCategoryInput(e.target.value);
                                  setCategoryError("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveCategory();
                                }}
                                autoFocus
                              />
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: "6px 10px", fontSize: "11px", height: "34px" }}
                                onClick={handleSaveCategory}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: "6px 10px", fontSize: "11px", height: "34px", color: "var(--danger)", borderColor: "rgba(239, 68, 68, 0.2)" }}
                                onClick={() => {
                                  setIsAddingCategory(false);
                                  setNewCategoryInput("");
                                  setCategoryError("");
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                            {categoryError && (
                              <span style={{ fontSize: "10px", color: "var(--danger)", fontWeight: "600", marginTop: "2px" }}>
                                {categoryError}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Priority</label>
                      <select className="select" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid-cols-2" style={{ gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Due Date & Time</label>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <input
                          type="date"
                          className="input"
                          style={{ flex: 1 }}
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                        />
                        <input
                          type="time"
                          className="input"
                          style={{ width: "100px" }}
                          value={dueTime}
                          onChange={(e) => setDueTime(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Status</label>
                      <select className="select" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="DONE">Done</option>
                        <option value="BACKLOG">Backlog</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div className="grid-cols-2" style={{ gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Estimated Time (minutes)</label>
                      <input
                        type="number"
                        className="input"
                        value={estimatedTime}
                        onChange={(e) => setEstimatedTime(Number(e.target.value))}
                      />
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600" }}>Actual Time Spent (minutes)</label>
                      <input
                        type="number"
                        className="input"
                        value={actualTime}
                        onChange={(e) => setActualTime(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "12px", alignItems: "center", margin: "8px 0" }}>
                    <input
                      type="checkbox"
                      id="chk-recurring"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                    />
                    <label htmlFor="chk-recurring" style={{ fontSize: "13px", fontWeight: "600" }}>Recurring Task</label>
                    {isRecurring && (
                      <select className="select" style={{ width: "120px", padding: "6px" }} value={recurrencePattern} onChange={(e) => setRecurrencePattern(e.target.value)}>
                        <option value="DAILY">Daily</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                      </select>
                    )}
                  </div>

                  <div className="grid-cols-3" style={{ gap: "8px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", fontWeight: "600" }}>Goal Link</label>
                      <select className="select" style={{ padding: "6px" }} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                        <option value="">None</option>
                        {goals.map((g) => (
                          <option key={g.id} value={g.id}>{g.title}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", fontWeight: "600" }}>Project Link</label>
                      <select className="select" style={{ padding: "6px" }} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                        <option value="">None</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>{p.title}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", fontWeight: "600" }}>Roadmap Step</label>
                      <select className="select" style={{ padding: "6px" }} value={roadmapNodeId} onChange={(e) => setRoadmapNodeId(e.target.value)}>
                        <option value="">None</option>
                        {roadmapNodes.map((rn) => (
                          <option key={rn.id} value={rn.id}>{rn.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSave}>
                Save Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
