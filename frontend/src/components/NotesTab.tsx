import { useState, useEffect, useMemo, useRef } from "react";
import type { Note, Goal, Task, Project, RoadmapNode } from "../types/lifeOs";
import { useFeedback } from "../hooks/useFeedback";

const exportToDoc = (title: string, htmlContent: string) => {
  const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' " +
        "xmlns:w='urn:schemas-microsoft-com:office:word' " +
        "xmlns='http://www.w3.org/TR/REC-html40'>" +
        "<head><title>Document</title><meta charset='utf-8'></head><body>";
  const footer = "</body></html>";
  const sourceHTML = header + htmlContent + footer;
  
  const fileBlob = new Blob(['\ufeff' + sourceHTML], {
    type: 'application/msword'
  });
  
  const url = URL.createObjectURL(fileBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title || 'document'}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

interface Props {
  notes: Note[];
  goals: Goal[];
  tasks: Task[];
  projects: Project[];
  roadmapNodes: RoadmapNode[];
  saveNote: (note: Note) => void;
  deleteNote: (type: "notes", id: string) => void;
}

export function NotesTab({ notes, goals, tasks, saveNote, deleteNote }: Props) {
  const { showConfirm, showToast } = useFeedback();
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<"updated" | "created" | "title">("updated");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Edit states
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Unclassified");
  const [goalId, setGoalId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [roadmapNodeId, setRoadmapNodeId] = useState("");
  
  // New note state flags
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [tags, setTags] = useState("");

  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("lifeos_custom_categories") || "[]");
    } catch {
      return [];
    }
  });

  const categories = useMemo(() => {
    const defaultCats = ["All", "Unclassified", "General", "Learning", "Work", "Ideas", "Reflections"];
    const noteCats = notes.map((n) => n.category).filter((c): c is string => !!c && c.trim() !== "");
    const merged = Array.from(new Set([...defaultCats, ...customCategories, ...noteCats]));
    return merged;
  }, [notes, customCategories]);

  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [isAddingNew, setIsAddingNew] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const [editorState, setEditorState] = useState({
    bold: false,
    italic: false,
    underline: false,
    h1: false,
    h2: false,
    p: false,
    bullet: false
  });

  const updateEditorActiveStates = () => {
    if (typeof document === 'undefined') return;
    const blockVal = (document.queryCommandValue('formatBlock') || '').toString().toLowerCase();
    setEditorState({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      h1: blockVal === 'h1' || blockVal === '<h1>',
      h2: blockVal === 'h2' || blockVal === '<h2>',
      p: blockVal === 'p' || blockVal === 'normal' || blockVal === '<p>',
      bullet: document.queryCommandState('insertUnorderedList')
    });
  };

  useEffect(() => {
    if (isEditing && editorRef.current) {
      editorRef.current.innerHTML = content;
      updateEditorActiveStates();
    } else {
      setEditorState({
        bold: false,
        italic: false,
        underline: false,
        h1: false,
        h2: false,
        p: false,
        bullet: false
      });
    }
  }, [isEditing, selectedNoteId, isAddingNew]);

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
    if (trimmed.toLowerCase() === "all" || trimmed.toLowerCase() === "unclassified" || trimmed.toLowerCase() === "general") {
      setCategoryError("Reserved category name");
      return;
    }
    if (categories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      setCategoryError("Category already exists");
      return;
    }

    const updated = [...customCategories, trimmed];
    setCustomCategories(updated);
    localStorage.setItem("lifeos_custom_categories", JSON.stringify(updated));
    setCategory(trimmed);
    setNewCategoryInput("");
    setIsAddingCategory(false);
    setCategoryError("");
  };

  // Extract all tags from notes
  const allTags = useMemo(() => {
    const tagsSet = new Set<string>();
    notes.forEach((n) => {
      if (n.tags) {
        n.tags.split(",").forEach((t) => {
          const trimmed = t.trim();
          if (trimmed) tagsSet.add(trimmed);
        });
      }
    });
    return Array.from(tagsSet);
  }, [notes]);

  // Filter notes
  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        // Filter by archive state
        const matchesArchive = showArchived ? n.isArchived : !n.isArchived;
        if (!matchesArchive) return false;

        // Search text match
        const matchesSearch =
          n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (n.content && n.content.toLowerCase().includes(searchQuery.toLowerCase()));
        if (!matchesSearch) return false;

        // Category match
        const noteCat = n.category || "Unclassified";
        const matchesCategory = selectedCategory === "All" || noteCat === selectedCategory;
        if (!matchesCategory) return false;

        // Tag filter match
        if (selectedTag) {
          const noteTags = n.tags ? n.tags.split(",").map(t => t.trim().toLowerCase()) : [];
          if (!noteTags.includes(selectedTag.toLowerCase())) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Pinned notes always go first
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;

        // Then apply chosen sorting parameter
        if (sortBy === "title") {
          return a.title.localeCompare(b.title);
        } else if (sortBy === "created") {
          const aTime = new Date(a.createdAt || 0).getTime();
          const bTime = new Date(b.createdAt || 0).getTime();
          return bTime - aTime;
        } else {
          // default "updated" sorting
          const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return bTime - aTime;
        }
      });
  }, [notes, showArchived, searchQuery, selectedCategory, selectedTag, sortBy]);

  const effectiveSelectedNoteId =
    selectedNoteId ?? (!isAddingNew && filteredNotes.length > 0 ? filteredNotes[0].id : null);

  const activeNote = notes.find((n) => n.id === effectiveSelectedNoteId);

  const handleStartAdd = () => {
    setSelectedNoteId(null);
    setIsAddingNew(true);
    setTitle("New Note");
    setContent("");
    setCategory("Unclassified");
    setGoalId("");
    setTaskId("");
    setProjectId("");
    setRoadmapNodeId("");
    setIsPinned(false);
    setIsFavorite(false);
    setIsArchived(false);
    setTags("");
    setIsEditing(true);
  };

  const handleStartEdit = (note: Note) => {
    setTitle(note.title);
    setContent(note.content || "");
    setCategory(note.category || "Unclassified");
    setGoalId(note.goalId || "");
    setTaskId(note.taskId || "");
    setProjectId(note.projectId || "");
    setRoadmapNodeId(note.roadmapNodeId || "");
    setIsPinned(note.isPinned || false);
    setIsFavorite(note.isFavorite || false);
    setIsArchived(note.isArchived || false);
    setTags(note.tags || "");
    setIsEditing(true);
  };

  const handleSave = () => {
    if (!title.trim()) {
      showToast("Please enter a note title.", "error");
      return;
    }

    const finalContent = editorRef.current ? editorRef.current.innerHTML : content;
    setContent(finalContent);
    const noteId = activeNote?.id || crypto.randomUUID();
    const noteData: Note = {
      id: noteId,
      title,
      content: finalContent,
      category: category || "Unclassified",
      goalId: goalId || undefined,
      taskId: taskId || undefined,
      projectId: projectId || undefined,
      roadmapNodeId: roadmapNodeId || undefined,
      isPinned,
      isFavorite,
      isArchived,
      tags: tags || undefined,
      createdAt: activeNote?.createdAt,
    };

    saveNote(noteData);
    setSelectedNoteId(noteId);
    setIsEditing(false);
    setIsAddingNew(false);
  };

  const togglePinStatus = (note: Note) => {
    saveNote({
      ...note,
      isPinned: !note.isPinned,
      updatedAt: new Date().toISOString()
    });
  };

  const toggleFavoriteStatus = (note: Note) => {
    saveNote({
      ...note,
      isFavorite: !note.isFavorite,
      updatedAt: new Date().toISOString()
    });
  };

  const toggleArchiveStatus = (note: Note) => {
    const updated = {
      ...note,
      isArchived: !note.isArchived,
      updatedAt: new Date().toISOString()
    };
    saveNote(updated);
    if (effectiveSelectedNoteId === note.id) {
      setSelectedNoteId(null);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div className="header-row">
        <div className="title-section">
          <h1>Notes</h1>
          <p>Capture ideas, write freeform thoughts, draft documents, and link them to tasks or roadmaps.</p>
        </div>
        <button className="btn btn-primary" onClick={handleStartAdd}>
          + New Note
        </button>
      </div>

      {/* Main Split Layout */}
      <div className="grid-cols-3" style={{ alignItems: "start" }}>
        {/* Left column: search, filters and list */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          
          {/* Active vs Archive Toggles & Sort */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="btn-group" style={{ display: "flex", gap: "4px" }}>
              <button
                className={`btn btn-secondary ${!showArchived ? "active" : ""}`}
                style={{ padding: "4px 8px", fontSize: "11px", backgroundColor: !showArchived ? "var(--primary-light)" : "transparent" }}
                onClick={() => { setShowArchived(false); setSelectedNoteId(null); }}
              >
                Active
              </button>
              <button
                className={`btn btn-secondary ${showArchived ? "active" : ""}`}
                style={{ padding: "4px 8px", fontSize: "11px", backgroundColor: showArchived ? "var(--primary-light)" : "transparent" }}
                onClick={() => { setShowArchived(true); setSelectedNoteId(null); }}
              >
                Archived
              </button>
            </div>
            
            <select
              className="select"
              style={{ padding: "4px 8px", fontSize: "11px", width: "120px" }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "updated" | "created" | "title")}
            >
              <option value="updated">Recent Edit</option>
              <option value="created">Created Date</option>
              <option value="title">Alphabetical</option>
            </select>
          </div>

          {/* Search bar */}
          <input
            type="text"
            className="input"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {/* Categories Selector */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {categories.map((cat) => (
              <button
                key={cat}
                className="btn"
                style={{
                  padding: "4px 10px",
                  fontSize: "11px",
                  backgroundColor: selectedCategory === cat ? "var(--primary)" : "var(--surface)",
                  color: selectedCategory === cat ? "var(--text-inverse)" : "var(--text-muted)",
                  border: `1px solid ${selectedCategory === cat ? "var(--primary)" : "var(--surface-border)"}`,
                }}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Tags cloud filtering */}
          {allTags.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "4px" }}>
              <span style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)" }}>Filter by Tag</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    style={{
                      padding: "2px 8px",
                      borderRadius: "12px",
                      border: "1px solid var(--surface-border)",
                      fontSize: "10px",
                      cursor: "pointer",
                      backgroundColor: selectedTag === tag ? "var(--primary)" : "var(--surface)",
                      color: selectedTag === tag ? "var(--text-inverse)" : "var(--text-muted)"
                    }}
                  >
                    #{tag}
                  </button>
                ))}
                {selectedTag && (
                  <button
                    onClick={() => setSelectedTag(null)}
                    style={{ background: "transparent", border: "none", color: "var(--danger)", fontSize: "10px", fontWeight: "600", cursor: "pointer" }}
                  >
                    Clear Tag
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Notes List */}
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px", maxHeight: "400px", overflowY: "auto" }}>
            {filteredNotes.length === 0 ? (
              <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                No notes found.
              </div>
            ) : (
              filteredNotes.map((note) => (
                <button
                  key={note.id}
                  className={`nav-item ${effectiveSelectedNoteId === note.id ? "active" : ""}`}
                  onClick={() => {
                    setSelectedNoteId(note.id);
                    setIsEditing(false);
                    setIsAddingNew(false);
                  }}
                  style={{
                    border: "1px solid var(--surface-border)",
                    backgroundColor: effectiveSelectedNoteId === note.id ? "var(--primary-light)" : "var(--surface)",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        {note.isPinned && (
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="var(--primary)" stroke="var(--primary)" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          </svg>
                        )}
                        {note.isFavorite && (
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="var(--warning)" stroke="var(--warning)">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                        )}
                        <span style={{ fontWeight: "600", fontSize: "14px" }}>{note.title}</span>
                      </div>
                      <span className="tag" style={{ fontSize: "9px", padding: "1px 5px", textTransform: "lowercase" }}>
                        {note.category}
                      </span>
                    </div>
                    {note.content && (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left" }}>
                        {note.content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')}
                      </span>
                    )}
                    {note.tags && (
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "2px" }}>
                        {note.tags.split(",").map((t, idx) => (
                          <span key={idx} style={{ fontSize: "8px", color: "var(--text-muted)" }}>
                            #{t.trim()}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right column: active note view/edit */}
        <div className="card grid-span-2" style={{ minHeight: "500px", display: "flex", flexDirection: "column", gap: "20px" }}>
          {isEditing ? (
            /* EDITING INTERFACE */
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <input
                  type="text"
                  className="input"
                  style={{ fontSize: "20px", fontWeight: "700", flex: "1 1 240px", minWidth: "180px" }}
                  placeholder="Note Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  {!isAddingCategory ? (
                    <>
                      <select className="select" style={{ width: "130px" }} value={category} onChange={(e) => setCategory(e.target.value)}>
                        {categories.filter(c => c !== "All").map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <button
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
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="New category..."
                          style={{ width: "130px", padding: "6px 10px", fontSize: "13px", height: "34px" }}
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
                          className="btn btn-primary"
                          style={{ padding: "6px 10px", fontSize: "11px", height: "34px" }}
                          onClick={handleSaveCategory}
                        >
                          Save
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: "6px 10px", fontSize: "11px", height: "34px", color: "var(--danger)", borderColor: "rgba(239, 68, 68, 0.2)" }}
                          onClick={() => {
                            setIsAddingCategory(false);
                            setNewCategoryInput("");
                            setCategoryError("");
                          }}
                        >
                          ✕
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

              {/* Flags toggler row (Pin, Favorite, Archive) */}
              <div style={{ display: "flex", gap: "16px", padding: "4px 0" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer" }}>
                  <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                  📌 Pin Note
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer" }}>
                  <input type="checkbox" checked={isFavorite} onChange={(e) => setIsFavorite(e.target.checked)} />
                  ⭐ Favorite
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer" }}>
                  <input type="checkbox" checked={isArchived} onChange={(e) => setIsArchived(e.target.checked)} />
                  📦 Archive Note
                </label>
              </div>

              {/* Tags Input */}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-muted)" }}>Tags (comma-separated)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. work, project-xyz, ideas"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>

              {/* Formatting Toolbar */}
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", backgroundColor: "var(--surface)", border: "1px solid var(--surface-border)", padding: "6px", borderRadius: "var(--border-radius-sm)", marginBottom: "4px" }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.bold ? "var(--primary)" : "var(--surface)",
                    color: editorState.bold ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.bold ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('bold', false);
                    updateEditorActiveStates();
                  }}
                >
                  <b>B</b>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.italic ? "var(--primary)" : "var(--surface)",
                    color: editorState.italic ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.italic ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('italic', false);
                    updateEditorActiveStates();
                  }}
                >
                  <i>I</i>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.underline ? "var(--primary)" : "var(--surface)",
                    color: editorState.underline ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.underline ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('underline', false);
                    updateEditorActiveStates();
                  }}
                >
                  <u>U</u>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.h1 ? "var(--primary)" : "var(--surface)",
                    color: editorState.h1 ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.h1 ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('formatBlock', false, '<h1>');
                    updateEditorActiveStates();
                  }}
                >
                  H1
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.h2 ? "var(--primary)" : "var(--surface)",
                    color: editorState.h2 ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.h2 ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('formatBlock', false, '<h2>');
                    updateEditorActiveStates();
                  }}
                >
                  H2
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.p ? "var(--primary)" : "var(--surface)",
                    color: editorState.p ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.p ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('formatBlock', false, '<p>');
                    updateEditorActiveStates();
                  }}
                >
                  Paragraph
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: "4px 8px",
                    fontSize: "12px",
                    minWidth: "32px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editorState.bullet ? "var(--primary)" : "var(--surface)",
                    color: editorState.bullet ? "var(--text-inverse)" : "var(--text)",
                    border: `1px solid ${editorState.bullet ? "var(--primary)" : "var(--surface-border)"}`,
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand('insertUnorderedList', false);
                    updateEditorActiveStates();
                  }}
                >
                  • Bullet
                </button>
              </div>

              {/* Content Editable Editor */}
              <div
                ref={editorRef}
                contentEditable
                className="input"
                suppressContentEditableWarning={true}
                onKeyUp={updateEditorActiveStates}
                onMouseUp={updateEditorActiveStates}
                onFocus={updateEditorActiveStates}
                style={{
                  minHeight: "220px",
                  maxHeight: "350px",
                  overflowY: "auto",
                  padding: "16px",
                  backgroundColor: "var(--bg)",
                  border: "1px solid var(--surface-border)",
                  borderRadius: "var(--border-radius-sm)",
                  fontFamily: "var(--font-sans)",
                  fontSize: "15px",
                  lineHeight: "160%",
                  outline: "none",
                }}
              />

              {/* Connections config */}
              <div className="grid-cols-2" style={{ gap: "12px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: "600" }}>Link to Goal</label>
                  <select className="select" style={{ padding: "6px" }} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                    <option value="">None</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>{g.title}</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: "600" }}>Link to Task</label>
                  <select className="select" style={{ padding: "6px" }} value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                    <option value="">None</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsEditing(false);
                    if (isAddingNew) {
                      setIsAddingNew(false);
                      if (filteredNotes.length > 0) {
                        setSelectedNoteId(filteredNotes[0].id);
                      }
                    }
                  }}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSave}>
                  Save Note
                </button>
              </div>
            </div>
          ) : (
            /* VIEWING INTERFACE */
            activeNote ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                      <h2 style={{ margin: 0 }}>{activeNote.title}</h2>
                      
                      {/* Pinned action */}
                      <button
                        onClick={() => togglePinStatus(activeNote)}
                        style={{ background: "transparent", border: "none", cursor: "pointer", padding: "4px" }}
                        title={activeNote.isPinned ? "Unpin Note" : "Pin Note"}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill={activeNote.isPinned ? "var(--primary)" : "none"} stroke="var(--primary)" strokeWidth="2.5">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        </svg>
                      </button>

                      {/* Favorite action */}
                      <button
                        onClick={() => toggleFavoriteStatus(activeNote)}
                        style={{ background: "transparent", border: "none", cursor: "pointer", padding: "4px" }}
                        title={activeNote.isFavorite ? "Unfavorite" : "Mark as Favorite"}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill={activeNote.isFavorite ? "var(--warning)" : "none"} stroke="var(--warning)" strokeWidth="2.5">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <span className="tag">{activeNote.category}</span>
                      {activeNote.isArchived && <span className="tag" style={{ backgroundColor: "var(--danger)", color: "var(--text-inverse)" }}>Archived</span>}
                    </div>
                  </div>
                  
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 12px", fontSize: "13px" }}
                      onClick={() => exportToDoc(activeNote.title, activeNote.content || "")}
                    >
                      📥 Export DOC
                    </button>
                    <button type="button" className="btn btn-secondary" style={{ padding: "8px 12px", fontSize: "13px" }} onClick={() => handleStartEdit(activeNote)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`btn ${activeNote.isArchived ? "btn-primary" : "btn-secondary"}`}
                      style={{ padding: "8px 12px", fontSize: "13px" }}
                      onClick={() => toggleArchiveStatus(activeNote)}
                    >
                      {activeNote.isArchived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ background: "transparent", color: "var(--danger)", padding: "8px 12px", fontSize: "13px" }}
                      onClick={() => {
                        showConfirm(`Delete note "${activeNote.title}"?`, () => {
                          deleteNote("notes", activeNote.id);
                          setSelectedNoteId(null);
                        });
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Timestamps audit */}
                <div style={{ fontSize: "11px", color: "var(--text-muted)", display: "flex", gap: "16px" }}>
                  <span>Created: {new Date(activeNote.createdAt || "").toLocaleString()}</span>
                  {activeNote.updatedAt && (
                    <span>Last Updated: {new Date(activeNote.updatedAt).toLocaleString()}</span>
                  )}
                </div>

                {/* Note tags */}
                {activeNote.tags && (
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {activeNote.tags.split(",").map((t, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: "11px",
                          backgroundColor: "var(--primary-light)",
                          color: "var(--primary)",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          fontWeight: "500"
                        }}
                      >
                        #{t.trim()}
                      </span>
                    ))}
                  </div>
                )}

                {/* Content body */}
                <div
                  style={{
                    fontSize: "15px",
                    lineHeight: "160%",
                    padding: "16px",
                    backgroundColor: "var(--bg)",
                    border: "1px solid var(--surface-border)",
                    borderRadius: "var(--border-radius-sm)",
                    flexGrow: 1,
                  }}
                  dangerouslySetInnerHTML={{ __html: activeNote.content || '<em style="color: var(--text-muted)">Empty note. Write some rich text content.</em>' }}
                />

                {/* Connections footer */}
                {(activeNote.goalId || activeNote.taskId) && (
                  <div style={{ borderTop: "1px solid var(--surface-border)", paddingTop: "14px", display: "flex", gap: "16px", flexWrap: "wrap" }}>
                    {activeNote.goalId && goals.find((g) => g.id === activeNote.goalId) && (
                      <span style={{ fontSize: "12px", color: "var(--primary)", fontWeight: "600" }}>
                        Linked Goal: {goals.find((g) => g.id === activeNote.goalId)?.title}
                      </span>
                    )}
                    {activeNote.taskId && tasks.find((t) => t.id === activeNote.taskId) && (
                      <span style={{ fontSize: "12px", color: "var(--accent)", fontWeight: "600" }}>
                        Linked Task: {tasks.find((t) => t.id === activeNote.taskId)?.title}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ margin: "auto", textAlign: "center", color: "var(--text-muted)" }}>
                Select a note or create a new one.
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
