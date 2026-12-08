import { useState, useMemo, useEffect } from "react";
import type {
  Timetable,
  TimetableActivity,
  TimetableAssignment,
  Task,
  Journal,
  WeeklySchedule,
  TimetableOverride,
} from "../types/lifeOs";
import { useFeedback } from "../hooks/useFeedback";
import { getLocalDateStr, getActiveScheduleProfile } from "../utils/calculators";

interface FreeTimeTimelineBlock {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  isFreeTime: true;
  duration: string;
  suggestion: string;
  color: string;
}

type TimelineDisplayItem = (TimetableActivity & { isFreeTime: false }) | FreeTimeTimelineBlock;

interface Props {
  timetables: Timetable[];
  timetableActivities: TimetableActivity[];
  timetableAssignments: TimetableAssignment[];
  saveTimetable: (timetable: Timetable, activities: TimetableActivity[]) => void;
  saveTimetableAssignment: (assignment: TimetableAssignment) => void;
  deleteEntity: (
    type: "goals" | "roadmaps" | "tasks" | "projects" | "learningItems" | "notes" | "journals" | "habits" | "horizonGoals" | "timetables" | "timetableOverrides" | "timetableAssignments",
    id: string
  ) => void;
  tasks: Task[];
  journals: Journal[];
  weeklySchedules?: WeeklySchedule[];
  timetableOverrides?: TimetableOverride[];
  saveWeeklySchedule?: (schedule: WeeklySchedule) => void;
  saveTimetableOverride?: (override: TimetableOverride) => void;
}

const TIMETABLE_TEMPLATES = [
  {
    name: "Startup Sprint",
    description: "High-intensity execution routine with syncs, deep focus blocks, and reviews.",
    color: "#6366f1",
    activities: [
      { title: "Daily Sync & Backlog Review", startTime: "09:00", endTime: "09:30", dayOfWeek: 1, location: "War Room", notes: "Review daily deliverables", color: "#6366f1" },
      { title: "Deep Work: Core Implementation", startTime: "09:30", endTime: "12:30", dayOfWeek: 1, location: "Focus Zone", notes: "No distractions. Phone off.", color: "#3b82f6" },
      { title: "Lunch & Walk", startTime: "12:30", endTime: "13:30", dayOfWeek: 1, location: "Outside", notes: "Fresh air, disconnect", color: "#10b981" },
      { title: "Collaborative Sync & Feedback", startTime: "13:30", endTime: "15:00", dayOfWeek: 1, location: "Meet / Zoom", notes: "Review PRs & roadblocks", color: "#8b5cf6" },
      { title: "Administrative & Clean-up", startTime: "15:00", endTime: "16:00", dayOfWeek: 1, location: "Desk", notes: "Log tasks, reply to emails", color: "#f59e0b" },
    ]
  },
  {
    name: "Monk Mode",
    description: "Isolation routine designed for extreme learning, skill acquisition, and training.",
    color: "#7c2d12",
    activities: [
      { title: "Fasted Study & Reading", startTime: "07:00", endTime: "09:00", dayOfWeek: 1, location: "Library", notes: "No screens except e-reader", color: "#7c2d12" },
      { title: "Physical Conditioning", startTime: "09:00", endTime: "10:30", dayOfWeek: 1, location: "Gym", notes: "Strength training block", color: "#ec4899" },
      { title: "Technical Core Skills", startTime: "11:00", endTime: "14:00", dayOfWeek: 1, location: "Desk", notes: "Deep technical skill building", color: "#06b6d4" },
      { title: "Reflective Writing & Journaling", startTime: "15:00", endTime: "16:30", dayOfWeek: 1, location: "Home", notes: "Analyze insights & lessons", color: "#84cc16" },
    ]
  },
  {
    name: "Exam Preparation",
    description: "Targeted revision cycles, mock tests, and active recall sessions.",
    color: "#dc2626",
    activities: [
      { title: "Active Recall Session", startTime: "08:30", endTime: "10:30", dayOfWeek: 1, location: "Study Room", notes: "Anki deck / Flashcards review", color: "#dc2626" },
      { title: "Mock Test Practice", startTime: "11:00", endTime: "13:00", dayOfWeek: 1, location: "Quiet Desk", notes: "Timed simulation", color: "#ea580c" },
      { title: "Weakness Analysis & Remediation", startTime: "14:00", endTime: "16:00", dayOfWeek: 1, location: "Desk", notes: "Targeted textbook reading", color: "#f59e0b" },
    ]
  }
];

export function TimetableTab({
  timetables,
  timetableActivities,
  timetableAssignments,
  saveTimetable,
  saveTimetableAssignment,
  deleteEntity
}: Props) {
  const { showToast, showConfirm } = useFeedback();

  // Navigation: "today" (landing screen) | "collections" (my routines/workspace)
  const [activeTab, setActiveTab] = useState<"today" | "collections">("today");
  const [selectedTimetableId, setSelectedTimetableId] = useState<string | null>(null);

  // Modal control states
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [isAdvancedCollapsed, setIsAdvancedCollapsed] = useState(true);
  const [showCreateCollectionModal, setShowCreateCollectionModal] = useState(false);
  const [selectedEventDetails, setSelectedEventDetails] = useState<TimetableActivity | null>(null);

  // Form states
  const [formTitle, setFormTitle] = useState("");
  const [formStartTime, setFormStartTime] = useState("09:00");
  const [formEndTime, setFormEndTime] = useState("10:00");
  const [formLocation, setFormLocation] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formColor, setFormColor] = useState("#6366f1");
  const [formReminder, setFormReminder] = useState<number>(0);
  const [formDuration, setFormDuration] = useState("");
  const [editingActivity, setEditingActivity] = useState<TimetableActivity | null>(null);

  const addOneHour = (timeStr: string): string => {
    const [h, m] = timeStr.split(":").map(Number);
    const newH = (h + 1) % 24;
    return `${String(newH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const handleStartTimeChange = (newStartTime: string) => {
    setFormStartTime(newStartTime);
    if (formDuration && !isNaN(Number(formDuration))) {
      const hours = Number(formDuration);
      const [startH, startM] = newStartTime.split(":").map(Number);
      const totalMinutes = startH * 60 + startM + Math.round(hours * 60);
      const newH = Math.floor(totalMinutes / 60) % 24;
      const newM = Math.floor(totalMinutes % 60);
      setFormEndTime(`${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`);
    }
  };

  const handleDurationChange = (val: string) => {
    setFormDuration(val);
    if (!val || isNaN(Number(val))) return;
    const hours = Number(val);
    const [startH, startM] = formStartTime.split(":").map(Number);
    const totalMinutes = startH * 60 + startM + Math.round(hours * 60);
    const newH = Math.floor(totalMinutes / 60) % 24;
    const newM = Math.floor(totalMinutes % 60);
    setFormEndTime(`${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`);
  };

  const [collectionName, setCollectionName] = useState("");
  const [collectionDesc, setCollectionDesc] = useState("");
  const [collectionColor, setCollectionColor] = useState("#6366f1");

  const [assignPreset, setAssignPreset] = useState<'today' | 'tomorrow' | 'week' | 'indefinite' | 'custom'>('indefinite');
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  // Timeline tracking
  const todayDateStr = getLocalDateStr();

  const [currentTimeMins, setCurrentTimeMins] = useState(new Date().getHours() * 60 + new Date().getMinutes());

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMins(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const effectiveSelectedTimetableId = selectedTimetableId ?? (timetables.length > 0 ? timetables[0].id : null);

  const activeCollection = useMemo(() => {
    return timetables.find(t => t.id === effectiveSelectedTimetableId) || null;
  }, [timetables, effectiveSelectedTimetableId]);

  // Resolves currently active routine based on chronological assignment
  const resolvedActiveProfile = useMemo(() => {
    return getActiveScheduleProfile(timetableAssignments, timetables, todayDateStr);
  }, [timetableAssignments, timetables, todayDateStr]);

  const timeToMinutes = (tStr: string) => {
    const [h, m] = tStr.split(":").map(Number);
    return h * 60 + m;
  };

  // Convert minutes back to HH:MM format
  const minutesToTimeStr = (mins: number) => {
    const h = Math.floor(mins / 60).toString().padStart(2, "0");
    const m = (mins % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
  };

  const getSuggestions = () => [
    "Review active goals and check milestones",
    "Continue notes drafts or archive finished thoughts",
    "Review task backlogs and schedule priorities",
    "Perform daily reflections or log gratitude notes",
    "Spend 15 mins reviewing learning bookmarks"
  ];

  // Raw active schedule activities today
  const todayRawList = useMemo(() => {
    if (!resolvedActiveProfile) return [];
    return timetableActivities
      .filter((act) => act.timetableId === resolvedActiveProfile.id)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [resolvedActiveProfile, timetableActivities]);

  // Visual layout for today, injecting free time blocks
  const todayTimelineWithGaps = useMemo(() => {
    const listWithGaps: TimelineDisplayItem[] = [];
    let lastMinutes = timeToMinutes("06:00");

    todayRawList.forEach((act) => {
      const actStart = timeToMinutes(act.startTime);
      const actEnd = timeToMinutes(act.endTime);

      if (actStart > lastMinutes) {
        const gapDuration = actStart - lastMinutes;
        if (gapDuration >= 30) {
          const hours = Math.floor(gapDuration / 60);
          const mins = gapDuration % 60;
          const durationStr = hours > 0 
            ? `${hours} hr${hours > 1 ? "s" : ""}${mins > 0 ? ` ${mins} m` : ""}`
            : `${mins} mins`;

          const suggestions = getSuggestions();
          const suggestionIdx = Math.floor((lastMinutes / 60) % suggestions.length);

          listWithGaps.push({
            id: `free_${lastMinutes}_${actStart}`,
            title: "Free Time Block",
            startTime: minutesToTimeStr(lastMinutes),
            endTime: act.startTime,
            isFreeTime: true,
            duration: durationStr,
            suggestion: suggestions[suggestionIdx],
            color: "rgba(100, 116, 139, 0.04)"
          });
        }
      }

      listWithGaps.push({ ...act, isFreeTime: false });
      lastMinutes = Math.max(lastMinutes, actEnd);
    });

    const endOfDay = timeToMinutes("23:00");
    if (lastMinutes < endOfDay) {
      const gapDuration = endOfDay - lastMinutes;
      if (gapDuration >= 30) {
        const hours = Math.floor(gapDuration / 60);
        const mins = gapDuration % 60;
        const durationStr = hours > 0 
          ? `${hours} hr${hours > 1 ? "s" : ""}${mins > 0 ? ` ${mins} m` : ""}`
          : `${mins} mins`;

        const suggestions = getSuggestions();
        const suggestionIdx = Math.floor((lastMinutes / 60) % suggestions.length);

        listWithGaps.push({
          id: `free_${lastMinutes}_${endOfDay}`,
          title: "Free Time Block",
          startTime: minutesToTimeStr(lastMinutes),
          endTime: "23:00",
          isFreeTime: true,
          duration: durationStr,
          suggestion: suggestions[suggestionIdx],
          color: "rgba(100, 116, 139, 0.04)"
        });
      }
    }

    return listWithGaps;
  }, [todayRawList]);

  // Resolve current happening & next up activity
  const { currentEvent, nextEvent, minutesRemaining } = useMemo(() => {
    let current: TimetableActivity | null = null;
    let next: TimetableActivity | null = null;
    let remaining = 0;

    todayRawList.forEach((act) => {
      const startMin = timeToMinutes(act.startTime);
      const endMin = timeToMinutes(act.endTime);

      if (currentTimeMins >= startMin && currentTimeMins < endMin) {
        current = act;
        remaining = endMin - currentTimeMins;
      } else if (startMin >= currentTimeMins && (!next || startMin < timeToMinutes(next.startTime))) {
        next = act;
      }
    });

    return {
      currentEvent: current as TimetableActivity | null,
      nextEvent: next as TimetableActivity | null,
      minutesRemaining: remaining,
    };
  }, [todayRawList, currentTimeMins]);

  // Routine designer activities (single-day, ignores weekday filter)
  const routineDesignerActivities = useMemo(() => {
    if (!effectiveSelectedTimetableId) return [];
    return timetableActivities
      .filter((act) => act.timetableId === effectiveSelectedTimetableId)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetableActivities, effectiveSelectedTimetableId]);

  const { totalPlannedMins, remainingFreeMins } = useMemo(() => {
    let total = 0;
    routineDesignerActivities.forEach((act) => {
      if (act.isFreeTime) return;
      const startMins = timeToMinutes(act.startTime);
      const endMins = timeToMinutes(act.endTime);
      if (endMins > startMins) {
        total += (endMins - startMins);
      }
    });
    return {
      totalPlannedMins: total,
      remainingFreeMins: Math.max(0, 1440 - total),
    };
  }, [routineDesignerActivities]);

  const plannedHoursStr = (totalPlannedMins / 60).toFixed(1);
  const freeHoursStr = (remainingFreeMins / 60).toFixed(1);

  const [isSaving, setIsSaving] = useState(false);
  const [eventFormError, setEventFormError] = useState("");
  const [collectionFormError, setCollectionFormError] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showAddEventModal) {
        setShowAddEventModal(false);
        setIsAdvancedCollapsed(true);
        setEventFormError("");
      } else if (showCreateCollectionModal) {
        setShowCreateCollectionModal(false);
        setCollectionFormError("");
      } else if (selectedEventDetails) {
        setSelectedEventDetails(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAddEventModal, showCreateCollectionModal, selectedEventDetails]);

  const handleSaveEvent = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setEventFormError("");

    if (!effectiveSelectedTimetableId || !formTitle.trim() || !formStartTime || !formEndTime) {
      const msg = "Please complete the required Title, Start, and End fields.";
      setEventFormError(msg);
      showToast(msg, "error");
      return;
    }

    const startVal = timeToMinutes(formStartTime);
    const endVal = timeToMinutes(formEndTime);
    if (endVal <= startVal) {
      const msg = "End Time must be strictly after Start Time.";
      setEventFormError(msg);
      showToast(msg, "error");
      return;
    }

    const conflictingSlot = timetableActivities.find((act) => {
      if (act.timetableId !== effectiveSelectedTimetableId) return false;
      if (editingActivity && act.id === editingActivity.id) return false;
      const otherStart = timeToMinutes(act.startTime);
      const otherEnd = timeToMinutes(act.endTime);
      return startVal < otherEnd && endVal > otherStart;
    });
    if (conflictingSlot) {
      const msg = `Time slot overlaps with "${conflictingSlot.title}" (${conflictingSlot.startTime} - ${conflictingSlot.endTime}).`;
      setEventFormError(msg);
      showToast(msg, "error");
      return;
    }

    setIsSaving(true);
    try {
      const targetId = editingActivity ? editingActivity.id : crypto.randomUUID();

      const newAct: TimetableActivity = {
        id: targetId,
        timetableId: effectiveSelectedTimetableId,
        dayOfWeek: 1, // Defaulting to 1 for daily routine patterns
        title: formTitle.trim(),
        startTime: formStartTime,
        endTime: formEndTime,
        location: formLocation.trim() || undefined,
        notes: formNotes.trim() || undefined,
        color: formColor,
        reminderOffset: formReminder || undefined,
      };

      const routineActs = timetableActivities.filter((act) => act.timetableId === effectiveSelectedTimetableId && act.id !== targetId);
      const updatedRoutineActs = [...routineActs, newAct].sort((a, b) => a.startTime.localeCompare(b.startTime));

      if (activeCollection) {
        saveTimetable(activeCollection, updatedRoutineActs);
        showToast(editingActivity ? "Routine event slot updated successfully" : "Routine event slot added successfully", "success");
      }

      setShowAddEventModal(false);
      setFormTitle("");
      setFormLocation("");
      setFormNotes("");
      setIsAdvancedCollapsed(true);
      setEditingActivity(null);
    } catch (err: unknown) {
      console.error("Save event failed:", err);
      showToast("Failed to save event slot. Please try again.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEvent = (id: string) => {
    if (!activeCollection) return;
    const remaining = timetableActivities.filter((act) => act.timetableId === effectiveSelectedTimetableId && act.id !== id);
    saveTimetable(activeCollection, remaining);
    setSelectedEventDetails(null);
    showToast("Routine slot deleted", "success");
  };

  const handleImportTemplate = (tpl: typeof TIMETABLE_TEMPLATES[0]) => {
    const newId = crypto.randomUUID();
    const newCollection: Timetable = {
      id: newId,
      name: tpl.name,
      description: tpl.description,
      color: tpl.color,
      isArchived: false,
    };

    const newActivities: TimetableActivity[] = tpl.activities.map((act) => ({
      ...act,
      id: crypto.randomUUID(),
      timetableId: newId,
    }));

    saveTimetable(newCollection, newActivities);
    setSelectedTimetableId(newId);
    setActiveTab("today");
    showToast(`Routine template "${tpl.name}" imported`, "success");
  };

  const handleSaveCollection = () => {
    if (!collectionName.trim()) {
      const msg = "Please enter a routine workspace name.";
      setCollectionFormError(msg);
      showToast(msg, "error");
      return;
    }
    setCollectionFormError("");
    const targetId = crypto.randomUUID();
    const collectionData: Timetable = {
      id: targetId,
      name: collectionName.trim(),
      description: collectionDesc.trim() || undefined,
      color: collectionColor,
      isArchived: false,
    };

    saveTimetable(collectionData, []);
    setSelectedTimetableId(targetId);
    setShowCreateCollectionModal(false);
    setCollectionName("");
    setCollectionDesc("");
    showToast("Routine created! Click + Add Time Slot to design it.", "success");
  };

  const handleCreateAssignment = () => {
    if (!effectiveSelectedTimetableId) {
      showToast("Please select a routine to assign first", "error");
      return;
    }

    let startDate = getLocalDateStr();
    let endDate: string | undefined = undefined;

    const today = new Date();

    if (assignPreset === 'today') {
      startDate = todayDateStr;
      endDate = todayDateStr;
    } else if (assignPreset === 'tomorrow') {
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      startDate = getLocalDateStr(tomorrow);
      endDate = getLocalDateStr(tomorrow);
    } else if (assignPreset === 'week') {
      startDate = todayDateStr;
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 6);
      endDate = getLocalDateStr(nextWeek);
    } else if (assignPreset === 'indefinite') {
      startDate = todayDateStr;
      endDate = undefined;
    } else if (assignPreset === 'custom') {
      if (!customStart) {
        showToast("Start Date is required for custom assignments", "error");
        return;
      }
      startDate = customStart;
      endDate = customEnd || undefined;
    }

    const newAssignment: TimetableAssignment = {
      id: crypto.randomUUID(),
      timetableId: effectiveSelectedTimetableId,
      startDate,
      endDate,
    };

    saveTimetableAssignment(newAssignment);
    showToast("Routine assigned successfully", "success");
  };

  const handleDuplicateRoutine = (t: Timetable) => {
    const newId = crypto.randomUUID();
    const copy: Timetable = {
      id: newId,
      name: `${t.name} (Copy)`,
      description: t.description,
      color: t.color,
      isArchived: false,
    };

    const currentActs = timetableActivities.filter(a => a.timetableId === t.id);
    const copiedActs = currentActs.map(a => ({
      ...a,
      id: crypto.randomUUID(),
      timetableId: newId,
    }));

    saveTimetable(copy, copiedActs);
    setSelectedTimetableId(newId);
    showToast(`Duplicated "${t.name}" successfully`, "success");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Brand Header & Navigation tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: "1px solid var(--surface-border)", paddingBottom: "1px", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ textAlign: "left", paddingBottom: "12px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "800", letterSpacing: "-0.5px", margin: 0 }}>Routine Planner</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: "4px 0 0" }}>Manage daily routines and schedule transitions effortlessly.</p>
        </div>

        <div style={{ display: "flex", gap: "24px" }}>
          {(["today", "collections"] as const).map((tab) => (
            <button
              key={tab}
              style={{
                background: "transparent",
                border: "none",
                fontSize: "14px",
                fontWeight: "700",
                padding: "16px 0",
                color: activeTab === tab ? "var(--primary)" : "var(--text-muted)",
                borderBottom: activeTab === tab ? "2px solid var(--primary)" : "2px solid transparent",
                cursor: "pointer",
                textTransform: "capitalize",
                transition: "var(--transition)"
              }}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "today" ? "Today's Routine" : "My Routines"}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Today Landing Screen */}
      {activeTab === "today" && (
        <div className="two-col-split">
          {/* Left Column: Happenings, Up Next, and Quick Switch */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Active Collection Status */}
            <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "8px", borderLeft: `6px solid ${resolvedActiveProfile?.color || "var(--surface-border)"}` }}>
              <span style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Current Schedule Routine</span>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "800", color: "var(--text)" }}>
                {resolvedActiveProfile ? resolvedActiveProfile.name : "No Routine Assigned"}
              </h3>
              {resolvedActiveProfile?.description && (
                <p style={{ margin: 0, fontSize: "12px", color: "var(--text-muted)" }}>{resolvedActiveProfile.description}</p>
              )}
            </div>

            {/* Happening Now */}
            <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px", borderLeft: currentEvent ? `6px solid ${currentEvent.color || "var(--primary)"}` : "6px solid var(--surface-border)" }}>
              <span style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Happening Now</span>
              {currentEvent ? (
                <div>
                  <h2 style={{ fontSize: "20px", fontWeight: "800", margin: "0 0 4px" }}>{currentEvent.title}</h2>
                  <div style={{ fontSize: "12.5px", fontWeight: "600", color: "var(--text-muted)" }}>{currentEvent.startTime} - {currentEvent.endTime}</div>
                  {currentEvent.location && (
                    <span style={{ display: "inline-block", fontSize: "11px", color: "var(--primary)", backgroundColor: "var(--primary-light)", padding: "2px 8px", borderRadius: "4px", marginTop: "8px", fontWeight: "600" }}>
                      {currentEvent.location}
                    </span>
                  )}
                  {minutesRemaining > 0 && (
                    <div style={{ marginTop: "12px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "var(--text-muted)", marginBottom: "4px" }}>
                        <span>Time Remaining</span>
                        <span>{minutesRemaining} mins</span>
                      </div>
                      <div style={{ height: "4px", backgroundColor: "var(--bg)", borderRadius: "2px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${Math.min(100, (minutesRemaining / (timeToMinutes(currentEvent.endTime) - timeToMinutes(currentEvent.startTime))) * 100)}%`, backgroundColor: currentEvent.color || "var(--primary)", borderRadius: "2px" }} />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <h2 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 4px", color: "var(--text-muted)" }}>Free Time</h2>
                  <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-muted)" }}>No routine activities running currently.</p>
                </div>
              )}
            </div>

            {/* Next Up */}
            <div className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "8px", borderLeft: nextEvent ? `4px solid ${nextEvent.color || "var(--primary)"}` : "4px solid var(--surface-border)" }}>
              <span style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Next Up</span>
              {nextEvent ? (
                <div>
                  <h4 style={{ margin: "0 0 2px", fontSize: "14px", fontWeight: "700" }}>{nextEvent.title}</h4>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>Starts at {nextEvent.startTime}</div>
                </div>
              ) : (
                <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>End of scheduled routine for today.</div>
              )}
            </div>

            {/* Quick Switch Routine */}
            <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <h3 style={{ margin: 0, fontSize: "14px", fontWeight: "700" }}>Quick Switch Routine</h3>
              {timetables.length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.4" }}>
                    No routines created yet. Create or import a routine template to activate it here.
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: "100%", padding: "8px 12px", fontSize: "12px" }}
                    onClick={() => setActiveTab("collections")}
                  >
                    Go to My Routines
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {timetables.slice(0, 4).map((t) => {
                    const isActive = resolvedActiveProfile?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`btn ${isActive ? "btn-primary" : "btn-secondary"}`}
                        style={{ width: "100%", justifyContent: "flex-start", padding: "8px 12px", fontSize: "12px" }}
                        onClick={() => {
                          setSelectedTimetableId(t.id);
                          const newAssignment: TimetableAssignment = {
                            id: crypto.randomUUID(),
                            timetableId: t.id,
                            startDate: todayDateStr,
                            endDate: undefined
                          };
                          saveTimetableAssignment(newAssignment);
                          showToast(`Activated routine "${t.name}" indefinitely`, "success");
                        }}
                      >
                        <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", backgroundColor: t.color || "var(--primary)", marginRight: "8px" }} />
                        {t.name} {isActive && " (Active)"}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Execution Timeline */}
          <div className="card" style={{ padding: "24px" }}>
            <h3 style={{ margin: "0 0 20px", fontSize: "16px", fontWeight: "800" }}>Today's Execution Timeline</h3>
            {todayTimelineWithGaps.length === 0 ? (
              <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)" }}>
                No active routine timeline defined for today. Assign routines inside "My Routines".
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px", position: "relative", paddingLeft: "32px" }}>
                <div style={{ position: "absolute", left: "10px", top: "10px", bottom: "10px", width: "2px", backgroundColor: "var(--surface-border)" }} />
                {todayTimelineWithGaps.map((item) => {
                  const isNow = currentEvent && currentEvent.id === item.id;
                  return (
                    <div
                      key={item.id}
                      style={{
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                        padding: item.isFreeTime ? "12px 16px" : "16px",
                        backgroundColor: item.isFreeTime ? "var(--bg)" : "var(--surface)",
                        borderRadius: "12px",
                        border: isNow ? "2px solid var(--primary)" : "1px solid var(--surface-border)",
                        borderLeft: `5px solid ${item.color || "var(--primary)"}`,
                        cursor: item.isFreeTime ? "default" : "pointer"
                      }}
                      onClick={() => {
                        if (!item.isFreeTime) setSelectedEventDetails(item);
                      }}
                    >
                      {/* Visual Timeline Dot */}
                      <div
                        style={{
                          position: "absolute",
                          left: "-27px",
                          top: "22px",
                          width: "12px",
                          height: "12px",
                          borderRadius: "50%",
                          backgroundColor: isNow ? "var(--primary)" : item.isFreeTime ? "var(--text-muted)" : "var(--surface-border)",
                          border: "3px solid var(--bg)"
                        }}
                      />

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-muted)" }}>{item.startTime} - {item.endTime}</span>
                        {item.isFreeTime && (
                          <span style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", backgroundColor: "rgba(0,0,0,0.05)", padding: "2px 6px", borderRadius: "4px" }}>
                            {item.duration} free
                          </span>
                        )}
                      </div>

                      <h4 style={{ margin: "4px 0", fontSize: "14.5px", fontWeight: "700", color: item.isFreeTime ? "var(--text-muted)" : "var(--text)" }}>{item.title}</h4>
                      {!item.isFreeTime && item.location && <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{item.location}</div>}

                      {item.isFreeTime && (
                        <div style={{ borderTop: "1px dashed var(--surface-border)", paddingTop: "8px", marginTop: "4px" }}>
                          <span style={{ fontSize: "10px", fontWeight: "800", color: "var(--primary)", textTransform: "uppercase" }}>Suggestion: </span>
                          <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "var(--text-muted)" }}>{item.suggestion}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. My Routines & Designer View */}
      {activeTab === "collections" && (
        <div className="two-col-split">
          {/* Left Column: Routines List & Assignment Settings */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "14px", fontWeight: "700" }}>Routine Workspaces</h3>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: "4px 10px", fontSize: "11px" }}
                  onClick={() => {
                    setCollectionFormError("");
                    setShowCreateCollectionModal(true);
                  }}
                >
                  + Create
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {timetables.map((t) => {
                  const isSel = effectiveSelectedTimetableId === t.id;
                  return (
                    <div
                      key={t.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        border: isSel ? "1px solid var(--primary)" : "1px solid var(--surface-border)",
                        backgroundColor: isSel ? "var(--primary-light)" : "var(--surface)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTimetableId(t.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          background: "transparent",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                          flex: 1,
                          minWidth: 0,
                          textAlign: "left",
                        }}
                      >
                        <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", backgroundColor: t.color, flexShrink: 0 }} />
                        <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
                      </button>
                      
                      <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: "2px 6px", fontSize: "10px" }} onClick={() => handleDuplicateRoutine(t)}>Copy</button>
                        <button type="button" className="btn btn-secondary" style={{ padding: "2px 6px", fontSize: "10px", color: "var(--danger)" }} onClick={() => {
                          showConfirm(`Delete "${t.name}"?`, () => {
                            deleteEntity("timetables", t.id);
                            if (isSel) setSelectedTimetableId(null);
                          });
                        }}>Delete</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chronological Assignment Form */}
            {activeCollection && (
              <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <h3 style={{ margin: 0, fontSize: "14px", fontWeight: "700" }}>Chronological Assignment</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-muted)" }}>Assignment Range</label>
                  <select
                    className="select"
                    value={assignPreset}
                    onChange={(e) => setAssignPreset(e.target.value as "today" | "tomorrow" | "week" | "indefinite" | "custom")}
                    style={{ padding: "6px", fontSize: "12.5px" }}
                  >
                    <option value="today">Use Today</option>
                    <option value="tomorrow">Use Tomorrow</option>
                    <option value="week">Use for Next 7 Days</option>
                    <option value="indefinite">Use Until I Change It (Indefinite)</option>
                    <option value="custom">Use for Custom Date Range</option>
                  </select>
                </div>

                {assignPreset === "custom" && (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "10px", color: "var(--text-muted)" }}>Start Date</label>
                      <input type="date" className="input" value={customStart} onChange={(e) => setCustomStart(e.target.value)} style={{ padding: "4px 8px", fontSize: "12px" }} />
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "10px", color: "var(--text-muted)" }}>End Date</label>
                      <input type="date" className="input" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} style={{ padding: "4px 8px", fontSize: "12px" }} />
                    </div>
                  </div>
                )}

                <button className="btn btn-primary" style={{ width: "100%", padding: "8px", fontSize: "12px", fontWeight: "600" }} onClick={handleCreateAssignment}>
                  Assign Routine
                </button>

                {/* List Assignments */}
                <div style={{ borderTop: "1px solid var(--surface-border)", paddingTop: "12px", marginTop: "4px" }}>
                  <h4 style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", margin: "0 0 8px" }}>Active Assignments</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "150px", overflowY: "auto" }}>
                    {timetableAssignments.filter(a => a.timetableId === activeCollection.id).length === 0 ? (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Not assigned to any dates.</span>
                    ) : (
                      timetableAssignments.filter(a => a.timetableId === activeCollection.id).map(a => (
                        <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", backgroundColor: "var(--bg)", borderRadius: "6px", border: "1px solid var(--surface-border)" }}>
                          <div style={{ fontSize: "11.5px", textAlign: "left" }}>
                            <strong style={{ display: "block" }}>{a.startDate}</strong>
                            <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{a.endDate ? `to ${a.endDate}` : "Indefinite"}</span>
                          </div>
                          <button className="btn btn-danger" style={{ padding: "2px 6px", fontSize: "10px", color: "var(--danger)", border: "none", background: "none" }} onClick={() => deleteEntity("timetableAssignments", a.id)}>Remove</button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Template Routines */}
            <div className="card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "14px", fontWeight: "700" }}>Routine Templates</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {TIMETABLE_TEMPLATES.map((tpl) => (
                  <div key={tpl.name} style={{ borderBottom: "1px solid var(--surface-border)", paddingBottom: "10px" }}>
                    <strong style={{ fontSize: "12.5px" }}>{tpl.name}</strong>
                    <p style={{ margin: "2px 0 8px", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.4" }}>{tpl.description}</p>
                    <button className="btn btn-secondary" style={{ width: "100%", padding: "4px 0", fontSize: "11px" }} onClick={() => handleImportTemplate(tpl)}>Import Template</button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Routine Designer Timeline */}
          <div className="card" style={{ padding: "24px", minHeight: "450px" }}>
            {activeCollection ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "800" }}>Routine Designer: {activeCollection.name}</h2>
                    <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>{activeCollection.description || "No description set."}</p>
                  </div>
                  <button 
                    type="button"
                    className="btn btn-primary" 
                    style={{ padding: "8px 14px", fontSize: "12.5px" }} 
                    onClick={() => {
                      const lastAct = routineDesignerActivities[routineDesignerActivities.length - 1];
                      const defaultStart = lastAct ? lastAct.endTime : "09:00";
                      const defaultEnd = lastAct ? addOneHour(lastAct.endTime) : "10:00";
                      setFormStartTime(defaultStart);
                      setFormEndTime(defaultEnd);
                      setFormDuration("");
                      setEditingActivity(null);
                      setFormTitle("");
                      setFormLocation("");
                      setFormNotes("");
                      setFormColor("#4f46e5");
                      setEventFormError("");
                      setShowAddEventModal(true);
                    }}
                  >
                    + Add Time Slot
                  </button>
                </div>

                {/* Summary cards */}
                <div style={{ display: "flex", gap: "12px", width: "100%", flexWrap: "wrap" }}>
                  <div className="card" style={{ flex: "1 1 140px", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "4px", backgroundColor: "var(--surface)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "600" }}>Total Planned</span>
                    <strong style={{ fontSize: "16px", color: "var(--primary)", whiteSpace: "nowrap" }}>{plannedHoursStr} hrs</strong>
                  </div>
                  <div className="card" style={{ flex: "1 1 140px", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "4px", backgroundColor: "var(--surface)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "600" }}>Remaining Free</span>
                    <strong style={{ fontSize: "16px", color: "var(--success)", whiteSpace: "nowrap" }}>{freeHoursStr} hrs</strong>
                  </div>
                  <div className="card" style={{ flex: "1 1 140px", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "4px", backgroundColor: "var(--surface)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "600" }}>Day Allocation</span>
                    <strong style={{ fontSize: "16px", color: totalPlannedMins > 1000 ? "var(--warning)" : "var(--text)" }}>
                      {Math.round((totalPlannedMins / 1440) * 100)}%
                    </strong>
                  </div>
                </div>

                {/* Designer list */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", position: "relative", paddingLeft: "24px" }}>
                  <div style={{ position: "absolute", left: "6px", top: "10px", bottom: "10px", width: "2px", backgroundColor: "var(--surface-border)" }} />
                  {routineDesignerActivities.length === 0 ? (
                    <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "12.5px", border: "1px dashed var(--surface-border)", borderRadius: "8px" }}>
                      No slots defined yet. Click "+ Add Time Slot" to start designing this routine.
                    </div>
                  ) : (
                    routineDesignerActivities.map((act) => (
                      <div
                        key={act.id}
                        style={{
                          position: "relative",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "12px 16px",
                          borderRadius: "8px",
                          border: "1px solid var(--surface-border)",
                          borderLeft: `4px solid ${act.color || activeCollection.color}`,
                          backgroundColor: "var(--surface)",
                          cursor: "pointer"
                        }}
                        onClick={() => setSelectedEventDetails(act)}
                      >
                        <div
                          style={{
                            position: "absolute",
                            left: "-23px",
                            top: "16px",
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            backgroundColor: "var(--surface-border)",
                            border: "2px solid var(--bg)"
                          }}
                        />

                        <div style={{ textAlign: "left" }}>
                          <span style={{ fontWeight: "800", fontSize: "13px", color: "var(--primary)" }}>{act.startTime} - {act.endTime}</span>
                          <strong style={{ fontSize: "13.5px", marginLeft: "12px" }}>{act.title}</strong>
                          {act.location && <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>{act.location}</div>}
                        </div>

                        <button
                          className="btn btn-secondary"
                          style={{ padding: "4px 8px", fontSize: "11px", color: "var(--danger)", background: "transparent", border: "none" }}
                          onClick={(e) => { e.stopPropagation(); handleDeleteEvent(act.id); }}
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div style={{ margin: "auto", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                Select a routine from the workspace list to view and design its timeline.
              </div>
            )}
          </div>
        </div>
      )}

      {/* DETAILED BOTTOM SHEET / SIDE DRAWER MODAL OVERLAY */}
      {selectedEventDetails && (
        <div
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            bottom: 0,
            width: "360px",
            backgroundColor: "var(--surface)",
            borderLeft: "1px solid var(--surface-border)",
            boxShadow: "-10px 0 30px rgba(0,0,0,0.08)",
            padding: "24px",
            zIndex: 100,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            textAlign: "left"
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "10px", padding: "2px 6px", backgroundColor: "var(--primary-light)", color: "var(--primary)", borderRadius: "4px", fontWeight: "700" }}>Routine Activity</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  className="btn btn-secondary"
                  style={{ padding: "4px 8px", fontSize: "11px" }}
                  onClick={() => {
                    setEditingActivity(selectedEventDetails);
                    setFormTitle(selectedEventDetails.title || "");
                    setFormStartTime(selectedEventDetails.startTime || "09:00");
                    setFormEndTime(selectedEventDetails.endTime || "10:00");
                    setFormLocation(selectedEventDetails.location || "");
                    setFormNotes(selectedEventDetails.notes || "");
                    setFormColor(selectedEventDetails.color || "#6366f1");
                    setFormReminder(selectedEventDetails.reminderOffset || 0);
                    // calculate duration if possible
                    const [sh, sm] = (selectedEventDetails.startTime || "09:00").split(":").map(Number);
                    const [eh, em] = (selectedEventDetails.endTime || "10:00").split(":").map(Number);
                    const diffMins = (eh * 60 + em) - (sh * 60 + sm);
                    if (diffMins > 0) {
                      setFormDuration((diffMins / 60).toFixed(1));
                    } else {
                      setFormDuration("");
                    }
                    setSelectedEventDetails(null);
                    setShowAddEventModal(true);
                  }}
                >
                  Edit
                </button>
                <button className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => setSelectedEventDetails(null)}>Close</button>
              </div>
            </div>

            <div>
              <h2 style={{ fontSize: "20px", fontWeight: "800", margin: "0 0 6px" }}>{selectedEventDetails.title}</h2>
              <div style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-muted)" }}>
                Time Slot: {selectedEventDetails.startTime} - {selectedEventDetails.endTime}
              </div>
            </div>

            {selectedEventDetails.location && (
              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase" }}>Location</label>
                <div style={{ fontSize: "13px", marginTop: "2px" }}>{selectedEventDetails.location}</div>
              </div>
            )}

            {selectedEventDetails.notes && (
              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase" }}>Notes</label>
                <div style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "2px", lineHeight: "1.4" }}>{selectedEventDetails.notes}</div>
              </div>
            )}
          </div>

          <button
            className="btn btn-danger"
            style={{ width: "100%", color: "var(--danger)" }}
            onClick={() => handleDeleteEvent(selectedEventDetails.id)}
          >
            Remove Event Slot
          </button>
        </div>
      )}

      {/* CREATE EVENT FAB MODAL WITH PROGRESSIVE DISCLOSURE */}
      {showAddEventModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            setShowAddEventModal(false);
            setIsAdvancedCollapsed(true);
            setEventFormError("");
          }}
        >
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={editingActivity ? "Edit Event Slot" : "Add Event Slot"}
            style={{ width: "440px", padding: "24px", display: "flex", flexDirection: "column", gap: "14px", textAlign: "left" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ marginBottom: 0 }}>
              <h3 style={{ fontSize: "16px", fontWeight: "800", margin: 0 }}>{editingActivity ? "Edit Event Slot" : "Add Event Slot"}</h3>
              <button
                type="button"
                className="btn btn-secondary"
                aria-label="Close"
                style={{ padding: "4px 8px" }}
                onClick={() => {
                  setShowAddEventModal(false);
                  setIsAdvancedCollapsed(true);
                  setEventFormError("");
                }}
              >
                ✕
              </button>
            </div>

            {eventFormError && (
              <div style={{ padding: "8px 12px", borderRadius: "6px", backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--danger)", color: "var(--danger)", fontSize: "12px", fontWeight: "600" }}>
                {eventFormError}
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontSize: "11px", fontWeight: "600" }}>Title *</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Core Coding Focus, Math lecture"
                value={formTitle}
                onChange={(e) => {
                  setFormTitle(e.target.value);
                  if (eventFormError) setEventFormError("");
                }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "11px", fontWeight: "600" }}>Start Time *</label>
                <input type="time" className="input" value={formStartTime} onChange={(e) => handleStartTimeChange(e.target.value)} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "11px", fontWeight: "600" }}>Duration (hours)</label>
                <input type="number" step="0.25" min="0" className="input" placeholder="e.g. 1.5" value={formDuration} onChange={(e) => handleDurationChange(e.target.value)} />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontSize: "11px", fontWeight: "600" }}>End Time *</label>
              <input type="time" className="input" value={formEndTime} onChange={(e) => setFormEndTime(e.target.value)} />
            </div>

            {/* PROGRESSIVE DISCLOSURE ACCORDION */}
            <div style={{ borderTop: "1px solid var(--surface-border)", paddingTop: "12px" }}>
              <button
                type="button"
                style={{ background: "transparent", border: "none", fontSize: "11px", fontWeight: "700", color: "var(--primary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                onClick={() => setIsAdvancedCollapsed(!isAdvancedCollapsed)}
              >
                {isAdvancedCollapsed ? "Show Advanced Settings" : "Hide Advanced Settings"}
              </button>

              {!isAdvancedCollapsed && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "11px", fontWeight: "600" }}>Location</label>
                    <input type="text" className="input" placeholder="Room 402, Gym" value={formLocation} onChange={(e) => setFormLocation(e.target.value)} />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "11px", fontWeight: "600" }}>Notes / Goals</label>
                    <input type="text" className="input" placeholder="Notes, attachments or goals links..." value={formNotes} onChange={(e) => setFormNotes(e.target.value)} />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", fontWeight: "600" }}>Color Tag</label>
                      <input type="color" style={{ width: "100%", height: "32px", border: "1px solid var(--surface-border)", borderRadius: "6px", cursor: "pointer" }} value={formColor} onChange={(e) => setFormColor(e.target.value)} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", fontWeight: "600" }}>Reminders</label>
                      <select className="select" value={formReminder} onChange={(e) => setFormReminder(Number(e.target.value))}>
                        <option value={0}>None</option>
                        <option value={5}>5 mins before</option>
                        <option value={15}>15 mins before</option>
                        <option value={30}>30 mins before</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "8px" }}>
              <button className="btn btn-secondary" onClick={() => { setShowAddEventModal(false); setIsAdvancedCollapsed(true); }}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveEvent} disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Event"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE COLLECTION WORKSPACE MODAL */}
      {showCreateCollectionModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            setShowCreateCollectionModal(false);
            setCollectionFormError("");
          }}
        >
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label="Create Routine Workspace"
            style={{ width: "420px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px", textAlign: "left" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ marginBottom: 0 }}>
              <h3 style={{ fontSize: "16px", fontWeight: "800", margin: 0 }}>Create Routine Workspace</h3>
              <button
                type="button"
                className="btn btn-secondary"
                aria-label="Close"
                style={{ padding: "4px 8px" }}
                onClick={() => {
                  setShowCreateCollectionModal(false);
                  setCollectionFormError("");
                }}
              >
                ✕
              </button>
            </div>

            {collectionFormError && (
              <div style={{ padding: "8px 12px", borderRadius: "6px", backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--danger)", color: "var(--danger)", fontSize: "12px", fontWeight: "600" }}>
                {collectionFormError}
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontSize: "11px", fontWeight: "600" }}>Name *</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Startup Sprint, Weekend"
                value={collectionName}
                onChange={(e) => {
                  setCollectionName(e.target.value);
                  if (collectionFormError) setCollectionFormError("");
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontSize: "11px", fontWeight: "600" }}>Description</label>
              <input type="text" className="input" placeholder="Describe your lifestyle routine" value={collectionDesc} onChange={(e) => setCollectionDesc(e.target.value)} />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "11px", fontWeight: "600" }}>Brand Color</label>
                <input type="color" value={collectionColor} onChange={(e) => setCollectionColor(e.target.value)} style={{ width: "60px", height: "30px", border: "1px solid var(--surface-border)", borderRadius: "6px", cursor: "pointer" }} />
              </div>
              <div style={{ display: "flex", gap: "6px", alignSelf: "flex-end" }}>
                <button className="btn btn-secondary" onClick={() => setShowCreateCollectionModal(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleSaveCollection}>Create</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
