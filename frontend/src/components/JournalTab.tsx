import { useState, useMemo } from "react";
import type { Journal } from "../types/lifeOs";
import { useFeedback } from "../hooks/useFeedback";
import { getLocalDateStr, isValidDateStr } from "../utils/calculators";

interface Props {
  journals: Journal[];
  saveJournal: (journal: Journal) => void;
  deleteJournal: (type: "journals", id: string) => void;
}

export function JournalTab({ journals, saveJournal, deleteJournal }: Props) {
  const { showToast, showConfirm } = useFeedback();
  const [selectedJournalId, setSelectedJournalId] = useState<string | null>(null);
  
  // View states
  const [viewMode, setViewMode] = useState<"timeline" | "calendar">("timeline");
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Calendar states
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth()); // 0-indexed

  // Form / Edit states
  const [isEditing, setIsEditing] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  
  const [entryDate, setEntryDate] = useState(getLocalDateStr());
  const [title, setTitle] = useState("");
  const [wins, setWins] = useState("");
  const [challenges, setChallenges] = useState("");
  const [lessonsLearned, setLessonsLearned] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [mood, setMood] = useState("3"); // 1-5
  const [energyLevel, setEnergyLevel] = useState("3"); // 1-5
  const [tags, setTags] = useState("");

  // Extract all tags from journals
  const allTags = useMemo(() => {
    const tagsSet = new Set<string>();
    journals.forEach((j) => {
      if (j.tags) {
        j.tags.split(",").forEach((t) => {
          const trimmed = t.trim();
          if (trimmed) tagsSet.add(trimmed);
        });
      }
    });
    return Array.from(tagsSet);
  }, [journals]);

  // Filter journals
  const filteredJournals = useMemo(() => {
    return journals
      .filter((j) => {
        // Filter by archive status
        const matchesArchive = showArchived ? j.isArchived : !j.isArchived;
        if (!matchesArchive) return false;

        // Filter by text search
        const query = searchQuery.toLowerCase();
        const matchesText =
          (j.title && j.title.toLowerCase().includes(query)) ||
          j.wins.toLowerCase().includes(query) ||
          j.challenges.toLowerCase().includes(query) ||
          j.lessonsLearned.toLowerCase().includes(query) ||
          j.gratitude.toLowerCase().includes(query);
        if (!matchesText) return false;

        // Filter by tag
        if (selectedTag) {
          const journalTags = j.tags ? j.tags.split(",").map(t => t.trim().toLowerCase()) : [];
          if (!journalTags.includes(selectedTag.toLowerCase())) return false;
        }

        return true;
      })
      .sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());
  }, [journals, showArchived, searchQuery, selectedTag]);

  const effectiveSelectedJournalId =
    selectedJournalId ?? (!isAdding && !isEditing && filteredJournals.length > 0 ? filteredJournals[0].id : null);

  const activeJournal = journals.find((j) => j.id === effectiveSelectedJournalId);

  const handleStartAdd = () => {
    setEntryDate(getLocalDateStr());
    setTitle("");
    setWins("");
    setChallenges("");
    setLessonsLearned("");
    setGratitude("");
    setMood("3");
    setEnergyLevel("3");
    setTags("");
    setIsAdding(true);
    setIsEditing(false);
  };

  const handleStartEdit = (j: Journal) => {
    setEntryDate(j.entryDate);
    setTitle(j.title || "");
    setWins(j.wins);
    setChallenges(j.challenges);
    setLessonsLearned(j.lessonsLearned);
    setGratitude(j.gratitude);
    setMood(j.mood || "3");
    setEnergyLevel(j.energyLevel || "3");
    setTags(j.tags || "");
    setIsEditing(true);
    setIsAdding(false);
  };

  const handleSave = () => {
    if (!entryDate) return;

    if (!isValidDateStr(entryDate)) {
      showToast("Please enter a valid date with a 4-digit year.", "error");
      return;
    }

    const todayStr = getLocalDateStr();
    if (entryDate > todayStr) {
      showToast("Cannot write a journal entry for a future date.", "error");
      return;
    }

    const journalId = isEditing && activeJournal ? activeJournal.id : crypto.randomUUID();

    const journalData: Journal = {
      id: journalId,
      entryDate,
      title: title.trim() || undefined,
      wins,
      challenges,
      lessonsLearned,
      gratitude,
      mood,
      energyLevel,
      tags: tags.trim() || undefined,
      isArchived: isEditing && activeJournal ? activeJournal.isArchived : false,
      createdAt: isEditing && activeJournal ? activeJournal.createdAt : undefined,
    };

    saveJournal(journalData);
    setSelectedJournalId(journalId);
    setIsAdding(false);
    setIsEditing(false);
  };

  const toggleArchiveStatus = (j: Journal) => {
    saveJournal({
      ...j,
      isArchived: !j.isArchived,
      updatedAt: new Date().toISOString()
    });
    if (effectiveSelectedJournalId === j.id) {
      setSelectedJournalId(null);
    }
  };

  // Render Rating Selectors
  const renderMoodSelector = (val: string, setter: (v: string) => void) => {
    const moods = [
      { num: "1", label: "😢 Very Low" },
      { num: "2", label: "😕 Low" },
      { num: "3", label: "😐 Neutral" },
      { num: "4", label: "🙂 Positive" },
      { num: "5", label: "🤩 Excellent" },
    ];
    return (
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {moods.map((m) => (
          <button
            key={m.num}
            type="button"
            className="btn"
            style={{
              padding: "6px 12px",
              fontSize: "12px",
              backgroundColor: val === m.num ? "var(--primary)" : "var(--surface)",
              color: val === m.num ? "var(--text-inverse)" : "var(--text)",
              border: `1px solid ${val === m.num ? "var(--primary)" : "var(--surface-border)"}`,
            }}
            onClick={() => setter(m.num)}
          >
            {m.label}
          </button>
        ))}
      </div>
    );
  };

  const renderEnergySelector = (val: string, setter: (v: string) => void) => {
    const energies = [
      { num: "1", label: "🥱 Exhausted" },
      { num: "2", label: "💤 Low" },
      { num: "3", label: "⚡ Good" },
      { num: "4", label: "💪 High" },
      { num: "5", label: "🔥 Peak" },
    ];
    return (
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {energies.map((e) => (
          <button
            key={e.num}
            type="button"
            className="btn"
            style={{
              padding: "6px 12px",
              fontSize: "12px",
              backgroundColor: val === e.num ? "var(--primary)" : "var(--surface)",
              color: val === e.num ? "var(--text-inverse)" : "var(--text)",
              border: `1px solid ${val === e.num ? "var(--primary)" : "var(--surface-border)"}`,
            }}
            onClick={() => setter(e.num)}
          >
            {e.label}
          </button>
        ))}
      </div>
    );
  };

  // Calendar Helpers
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay(); // 0=Sun, 6=Sat
  };

  const handlePrevMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  const calendarDays = useMemo(() => {
    const days = getDaysInMonth(currentYear, currentMonth);
    const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
    const arr = [];
    
    // Empty prefix padding
    for (let i = 0; i < firstDay; i++) {
      arr.push(null);
    }
    // Days numbers
    for (let i = 1; i <= days; i++) {
      arr.push(i);
    }
    return arr;
  }, [currentYear, currentMonth]);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div className="header-row">
        <div className="title-section">
          <h1>Journal</h1>
          <p>Document daily reflections, wins, lessons, and track mood trends over time.</p>
        </div>
        {!isAdding && !isEditing && (
          <button className="btn btn-primary" onClick={handleStartAdd}>
            + Log Entry
          </button>
        )}
      </div>

      {/* View Selectors & Filters */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
        <div className="btn-group" style={{ display: "flex", gap: "6px" }}>
          <button
            className={`btn btn-secondary ${viewMode === "timeline" ? "active" : ""}`}
            style={{ padding: "6px 12px", fontSize: "12px", backgroundColor: viewMode === "timeline" ? "var(--primary-light)" : "transparent" }}
            onClick={() => setViewMode("timeline")}
          >
            Timeline View
          </button>
          <button
            className={`btn btn-secondary ${viewMode === "calendar" ? "active" : ""}`}
            style={{ padding: "6px 12px", fontSize: "12px", backgroundColor: viewMode === "calendar" ? "var(--primary-light)" : "transparent" }}
            onClick={() => setViewMode("calendar")}
          >
            Calendar View
          </button>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div className="btn-group" style={{ display: "flex", gap: "4px" }}>
            <button
              className={`btn btn-secondary ${!showArchived ? "active" : ""}`}
              style={{ padding: "4px 8px", fontSize: "11px", backgroundColor: !showArchived ? "var(--primary-light)" : "transparent" }}
              onClick={() => { setShowArchived(false); setSelectedJournalId(null); }}
            >
              Active
            </button>
            <button
              className={`btn btn-secondary ${showArchived ? "active" : ""}`}
              style={{ padding: "4px 8px", fontSize: "11px", backgroundColor: showArchived ? "var(--primary-light)" : "transparent" }}
              onClick={() => { setShowArchived(true); setSelectedJournalId(null); }}
            >
              Archived
            </button>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Search entries..."
            style={{ width: "180px", padding: "6px 10px", fontSize: "12px" }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tags Clouds */}
      {allTags.length > 0 && (
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)" }}>Filter:</span>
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
            <button onClick={() => setSelectedTag(null)} style={{ background: "transparent", border: "none", color: "var(--danger)", fontSize: "10px", cursor: "pointer" }}>
              Clear
            </button>
          )}
        </div>
      )}

      {/* Main split layout */}
      <div className="grid-cols-3" style={{ alignItems: "start" }}>
        
        {/* Left Column: List (Timeline) or Calendar */}
        <div>
          {viewMode === "timeline" ? (
            /* TIMELINE VIEW LIST */
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", maxHeight: "550px", overflowY: "auto" }}>
              <h3 style={{ fontSize: "15px", margin: "0 0 8px 4px" }}>Timeline Entries</h3>
              {filteredJournals.length === 0 ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  No entries logged.
                </div>
              ) : (
                filteredJournals.map((j) => (
                  <button
                    key={j.id}
                    className={`nav-item ${effectiveSelectedJournalId === j.id && !isAdding && !isEditing ? "active" : ""}`}
                    onClick={() => {
                      setSelectedJournalId(j.id);
                      setIsAdding(false);
                      setIsEditing(false);
                    }}
                    style={{
                      border: "1px solid var(--surface-border)",
                      backgroundColor: effectiveSelectedJournalId === j.id && !isAdding && !isEditing ? "var(--primary-light)" : "var(--surface)",
                      textAlign: "left"
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", width: "100%" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontWeight: "600", fontSize: "13px" }}>
                          {new Date(j.entryDate).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </span>
                        <div style={{ display: "flex", gap: "4px" }}>
                          {j.mood && <span style={{ fontSize: "11px" }}>{j.mood === "5" ? "🤩" : j.mood === "4" ? "🙂" : j.mood === "3" ? "😐" : j.mood === "2" ? "😕" : "😢"}</span>}
                          {j.energyLevel && <span style={{ fontSize: "11px" }}>{j.energyLevel === "5" ? "🔥" : j.energyLevel === "4" ? "💪" : j.energyLevel === "3" ? "⚡" : j.energyLevel === "2" ? "💤" : "🥱"}</span>}
                        </div>
                      </div>
                      <span style={{ fontWeight: "700", fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {j.title || "Daily Reflection"}
                      </span>
                      {j.wins && (
                        <span style={{ fontSize: "11px", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          Wins: {j.wins}
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            /* CALENDAR VIEW GRID */
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <button className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={handlePrevMonth}>◀</button>
                <h3 style={{ fontSize: "15px", margin: 0 }}>{monthNames[currentMonth]} {currentYear}</h3>
                <button className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={handleNextMonth}>▶</button>
              </div>

              {/* Day header */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontWeight: "600", fontSize: "11px", color: "var(--text-muted)" }}>
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i}>{d}</div>)}
              </div>

              {/* Day cells */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px" }}>
                {calendarDays.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} />;
                  }

                  const mString = (currentMonth + 1).toString().padStart(2, "0");
                  const dString = day.toString().padStart(2, "0");
                  const dateStr = `${currentYear}-${mString}-${dString}`;

                  // Find active (non-archived) journal entries for this date
                  const matches = journals.filter(j => j.entryDate === dateStr && !j.isArchived);
                  const hasEntry = matches.length > 0;

                  return (
                    <button
                      key={day}
                      onClick={() => {
                        if (hasEntry) {
                          setSelectedJournalId(matches[0].id);
                          setViewMode("timeline");
                          setIsAdding(false);
                          setIsEditing(false);
                        } else {
                          setEntryDate(dateStr);
                          handleStartAdd();
                        }
                      }}
                      style={{
                        padding: "8px 4px",
                        borderRadius: "8px",
                        border: "1px solid var(--surface-border)",
                        fontSize: "12px",
                        fontWeight: "600",
                        cursor: "pointer",
                        position: "relative",
                        backgroundColor: hasEntry ? "var(--primary-light)" : "var(--surface)",
                        color: hasEntry ? "var(--primary)" : "var(--text)",
                      }}
                    >
                      <span>{day}</span>
                      {hasEntry && (
                        <span
                          style={{
                            position: "absolute",
                            bottom: "2px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: "4px",
                            height: "4px",
                            borderRadius: "50%",
                            backgroundColor: "var(--primary)"
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: View/Form */}
        <div className="card grid-span-2" style={{ minHeight: "500px", display: "flex", flexDirection: "column", gap: "20px" }}>
          {isAdding || isEditing ? (
            /* REFLECTION INPUT FORM */
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2>{isEditing ? "Edit Journal Entry" : "New Journal Entry"}</h2>
                <input
                  type="date"
                  className="input"
                  style={{ width: "160px" }}
                  value={entryDate}
                  max={getLocalDateStr()}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Entry Title (Optional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Morning Reflection, Weekly retrospective, etc."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid-cols-2" style={{ gap: "12px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "600" }}>Mood</label>
                  {renderMoodSelector(mood, setMood)}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "600" }}>Energy Level</label>
                  {renderEnergySelector(energyLevel, setEnergyLevel)}
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Wins & Achievements</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="What went well today?"
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Challenges Faced</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="What difficulties did you encounter?"
                  value={challenges}
                  onChange={(e) => setChallenges(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Lessons Learned</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Any new realizations or improvement plans?"
                  value={lessonsLearned}
                  onChange={(e) => setLessonsLearned(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Gratitude List</label>
                <input
                  type="text"
                  className="input"
                  placeholder="What are you grateful for today?"
                  value={gratitude}
                  onChange={(e) => setGratitude(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600" }}>Tags (comma-separated)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. personal, review, gratitude"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsAdding(false);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSave}>
                  Save Reflection
                </button>
              </div>
            </div>
          ) : (
            /* REFLECTION DETAIL VIEWER */
            activeJournal ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <h2 style={{ marginBottom: "4px" }}>{activeJournal.title || "Daily Reflection"}</h2>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-muted)" }}>
                        {new Date(activeJournal.entryDate).toLocaleDateString(undefined, {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                      {activeJournal.isArchived && <span className="tag" style={{ backgroundColor: "var(--danger)", color: "var(--text-inverse)" }}>Archived</span>}
                    </div>
                  </div>
                  
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-secondary" style={{ padding: "8px 12px", fontSize: "13px" }} onClick={() => handleStartEdit(activeJournal)}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-secondary" style={{ padding: "8px 12px", fontSize: "13px" }} onClick={() => toggleArchiveStatus(activeJournal)}>
                      {activeJournal.isArchived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ background: "transparent", color: "var(--danger)", padding: "8px 12px", fontSize: "13px" }}
                      onClick={() => {
                        showConfirm(`Delete journal entry "${activeJournal.title || activeJournal.entryDate}"?`, () => {
                          deleteJournal("journals", activeJournal.id);
                          setSelectedJournalId(null);
                        });
                      }}
                    >
                      Delete Entry
                    </button>
                  </div>
                </div>

                {/* Mood & Energy dials */}
                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", padding: "10px 14px", backgroundColor: "var(--bg)", borderRadius: "var(--border-radius-sm)", border: "1px solid var(--surface-border)" }}>
                  {activeJournal.mood && (
                    <span style={{ fontSize: "13px", fontWeight: "600" }}>
                      Mood: {activeJournal.mood === "5" ? "🤩 Excellent" : activeJournal.mood === "4" ? "🙂 Positive" : activeJournal.mood === "3" ? "😐 Neutral" : activeJournal.mood === "2" ? "😕 Low" : "😢 Very Low"}
                    </span>
                  )}
                  {activeJournal.energyLevel && (
                    <span style={{ fontSize: "13px", fontWeight: "600" }}>
                      Energy: {activeJournal.energyLevel === "5" ? "🔥 Peak" : activeJournal.energyLevel === "4" ? "💪 High" : activeJournal.energyLevel === "3" ? "⚡ Good" : activeJournal.energyLevel === "2" ? "💤 Low" : "🥱 Exhausted"}
                    </span>
                  )}
                </div>

                {/* Journal tags */}
                {activeJournal.tags && (
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {activeJournal.tags.split(",").map((t, idx) => (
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

                {/* Reflections content */}
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  {activeJournal.wins && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <h4 style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.03em" }}>Wins & Achievements</h4>
                      <p style={{ margin: 0, fontSize: "15px", whiteSpace: "pre-wrap" }}>{activeJournal.wins}</p>
                    </div>
                  )}

                  {activeJournal.challenges && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <h4 style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.03em" }}>Challenges</h4>
                      <p style={{ margin: 0, fontSize: "15px", whiteSpace: "pre-wrap" }}>{activeJournal.challenges}</p>
                    </div>
                  )}

                  {activeJournal.lessonsLearned && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <h4 style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.03em" }}>Lessons Learned</h4>
                      <p style={{ margin: 0, fontSize: "15px", whiteSpace: "pre-wrap" }}>{activeJournal.lessonsLearned}</p>
                    </div>
                  )}

                  {activeJournal.gratitude && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <h4 style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.03em" }}>Gratitude</h4>
                      <p style={{ margin: 0, fontSize: "15px", fontStyle: "italic" }}>"{activeJournal.gratitude}"</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ margin: "auto", textAlign: "center", color: "var(--text-muted)" }}>
                Select a journal entry or log a new one.
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
