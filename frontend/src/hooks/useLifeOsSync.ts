import { useState, useEffect, useCallback } from "react";
import type {
  Goal,
  Roadmap,
  RoadmapNode,
  Task,
  Project,
  ProjectMilestone,
  LearningItem,
  Note,
  Journal,
  Habit,
  HabitLog,
  HorizonGoal,
  Timetable,
  TimetableActivity,
  WeeklySchedule,
  TimetableOverride,
  TimetableAssignment,
} from "../types/lifeOs";
import { syncWithServer } from "../api/lifeOsApi";

export function useLifeOsSync() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [roadmapNodes, setRoadmapNodes] = useState<RoadmapNode[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectMilestones, setProjectMilestones] = useState<ProjectMilestone[]>([]);
  const [learningItems, setLearningItems] = useState<LearningItem[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [journals, setJournals] = useState<Journal[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [horizonGoals, setHorizonGoals] = useState<HorizonGoal[]>([]);
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const [timetableActivities, setTimetableActivities] = useState<TimetableActivity[]>([]);
  const [weeklySchedules, setWeeklySchedules] = useState<WeeklySchedule[]>([]);
  const [timetableOverrides, setTimetableOverrides] = useState<TimetableOverride[]>([]);
  const [timetableAssignments, setTimetableAssignments] = useState<TimetableAssignment[]>([]);

  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const [googleDriveConnected, setGoogleDriveConnected] = useState<boolean>(() => {
    const token = localStorage.getItem("lifeos_google_access_token");
    const expiryStr = localStorage.getItem("lifeos_google_token_expiry");
    if (token && expiryStr) {
      return new Date(expiryStr) > new Date();
    }
    return false;
  });
  const [googleDriveSyncing, setGoogleDriveSyncing] = useState(false);
  const [googleDriveSyncError, setGoogleDriveSyncError] = useState<string | null>(null);

  // Load from localStorage
  const loadLocalData = useCallback(() => {
    try {
      setGoals(JSON.parse(localStorage.getItem("lifeos_goals") || "[]"));
      setRoadmaps(JSON.parse(localStorage.getItem("lifeos_roadmaps") || "[]"));
      setRoadmapNodes(JSON.parse(localStorage.getItem("lifeos_roadmap_nodes") || "[]"));
      setTasks(JSON.parse(localStorage.getItem("lifeos_tasks") || "[]"));
      setProjects(JSON.parse(localStorage.getItem("lifeos_projects") || "[]"));
      setProjectMilestones(JSON.parse(localStorage.getItem("lifeos_project_milestones") || "[]"));
      setLearningItems(JSON.parse(localStorage.getItem("lifeos_learning_items") || "[]"));
      setNotes(JSON.parse(localStorage.getItem("lifeos_notes") || "[]"));
      setJournals(JSON.parse(localStorage.getItem("lifeos_journals") || "[]"));
      setHabits(JSON.parse(localStorage.getItem("lifeos_habits") || "[]"));
      setHabitLogs(JSON.parse(localStorage.getItem("lifeos_habit_logs") || "[]"));
      setHorizonGoals(JSON.parse(localStorage.getItem("lifeos_horizon_goals") || "[]"));
      setTimetables(JSON.parse(localStorage.getItem("lifeos_timetables") || "[]"));
      setTimetableActivities(JSON.parse(localStorage.getItem("lifeos_timetable_activities") || "[]"));
      setWeeklySchedules(JSON.parse(localStorage.getItem("lifeos_weekly_schedules") || "[]"));
      setTimetableOverrides(JSON.parse(localStorage.getItem("lifeos_timetable_overrides") || "[]"));
      setTimetableAssignments(JSON.parse(localStorage.getItem("lifeos_timetable_assignments") || "[]"));
      setLastSyncTime(localStorage.getItem("lifeos_last_sync_time"));
    } catch (e) {
      console.error("Failed to load local data", e);
    }
  }, []);

  useEffect(() => {
    loadLocalData();
  }, [loadLocalData]);


  // Helper to save all data locally
  const saveAllLocal = (
    newGoals: Goal[],
    newRoadmaps: Roadmap[],
    newNodes: RoadmapNode[],
    newTasks: Task[],
    newProjects: Project[],
    newMilestones: ProjectMilestone[],
    newLearning: LearningItem[],
    newNotes: Note[],
    newJournals: Journal[],
    newHabits: Habit[],
    newLogs: HabitLog[],
    syncTime?: string,
    newHorizonGoals?: HorizonGoal[],
    newTimetables?: Timetable[],
    newActivities?: TimetableActivity[],
    newSchedules?: WeeklySchedule[],
    newOverrides?: TimetableOverride[],
    newAssignments?: TimetableAssignment[]
  ) => {
    const goalsToSave = newGoals || [];
    const roadmapsToSave = newRoadmaps || [];
    const nodesToSave = newNodes || [];
    const tasksToSave = newTasks || [];
    const projectsToSave = newProjects || [];
    const milestonesToSave = newMilestones || [];
    const learningToSave = newLearning || [];
    const notesToSave = newNotes || [];
    const journalsToSave = newJournals || [];
    const habitsToSave = newHabits || [];
    const logsToSave = newLogs || [];

    localStorage.setItem("lifeos_goals", JSON.stringify(goalsToSave));
    localStorage.setItem("lifeos_roadmaps", JSON.stringify(roadmapsToSave));
    localStorage.setItem("lifeos_roadmap_nodes", JSON.stringify(nodesToSave));
    localStorage.setItem("lifeos_tasks", JSON.stringify(tasksToSave));
    localStorage.setItem("lifeos_projects", JSON.stringify(projectsToSave));
    localStorage.setItem("lifeos_project_milestones", JSON.stringify(milestonesToSave));
    localStorage.setItem("lifeos_learning_items", JSON.stringify(learningToSave));
    localStorage.setItem("lifeos_notes", JSON.stringify(notesToSave));
    localStorage.setItem("lifeos_journals", JSON.stringify(journalsToSave));
    localStorage.setItem("lifeos_habits", JSON.stringify(habitsToSave));
    localStorage.setItem("lifeos_habit_logs", JSON.stringify(logsToSave));
    
    const timetablesToSave = (newTimetables !== undefined ? newTimetables : timetables) || [];
    const activitiesToSave = (newActivities !== undefined ? newActivities : timetableActivities) || [];
    const schedulesToSave = (newSchedules !== undefined ? newSchedules : weeklySchedules) || [];
    const overridesToSave = (newOverrides !== undefined ? newOverrides : timetableOverrides) || [];
    const assignmentsToSave = (newAssignments !== undefined ? newAssignments : timetableAssignments) || [];

    localStorage.setItem("lifeos_timetables", JSON.stringify(timetablesToSave));
    localStorage.setItem("lifeos_timetable_activities", JSON.stringify(activitiesToSave));
    localStorage.setItem("lifeos_weekly_schedules", JSON.stringify(schedulesToSave));
    localStorage.setItem("lifeos_timetable_overrides", JSON.stringify(overridesToSave));
    localStorage.setItem("lifeos_timetable_assignments", JSON.stringify(assignmentsToSave));

    const horizonToSave = (newHorizonGoals !== undefined ? newHorizonGoals : horizonGoals) || [];
    localStorage.setItem("lifeos_horizon_goals", JSON.stringify(horizonToSave));

    if (syncTime) {
      localStorage.setItem("lifeos_last_sync_time", syncTime);
      setLastSyncTime(syncTime);
    }

    setGoals(goalsToSave);
    setRoadmaps(roadmapsToSave);
    setRoadmapNodes(nodesToSave);
    setTasks(tasksToSave);
    setProjects(projectsToSave);
    setProjectMilestones(milestonesToSave);
    setLearningItems(learningToSave);
    setNotes(notesToSave);
    setJournals(journalsToSave);
    setHabits(habitsToSave);
    setHabitLogs(logsToSave);
    setHorizonGoals(horizonToSave);

    setTimetables(timetablesToSave);
    setTimetableActivities(activitiesToSave);
    setWeeklySchedules(schedulesToSave);
    setTimetableOverrides(overridesToSave);
    setTimetableAssignments(assignmentsToSave);
  };

  const syncWithGoogleDrive = useCallback(async (token: string) => {
    setGoogleDriveSyncing(true);
    setGoogleDriveSyncError(null);
    setSyncStatus("syncing");
    try {
      // 1. Search for lifeos_backup.json on Google Drive
      const searchRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=name='lifeos_backup.json'+and+trashed=false&spaces=drive`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!searchRes.ok) {
        throw new Error(`Google Drive search failed: ${searchRes.status}`);
      }

      const searchData = await searchRes.json();
      const files = searchData.files || [];
      const backupFile = files[0];

      let mergedPayload = {
        goals,
        roadmaps,
        roadmapNodes,
        tasks,
        projects,
        projectMilestones,
        learningItems,
        notes,
        journals,
        habits,
        habitLogs,
        horizonGoals,
        timetables,
        timetableActivities,
        weeklySchedules,
        timetableOverrides,
      };

      const mergeLists = <T extends { id: string; updatedAt?: string; createdAt?: string }>(localList: T[], remoteList: T[]): T[] => {
        const mergedMap = new Map(localList.map((item) => [item.id, item]));
        remoteList.forEach((remoteItem) => {
          const localItem = mergedMap.get(remoteItem.id);
          if (!localItem) {
            mergedMap.set(remoteItem.id, remoteItem);
          } else {
            const localTime = localItem.updatedAt || localItem.createdAt || "";
            const remoteTime = remoteItem.updatedAt || remoteItem.createdAt || "";
            if (remoteTime > localTime) {
              mergedMap.set(remoteItem.id, remoteItem);
            }
          }
        });
        return Array.from(mergedMap.values());
      };

      let fileId = backupFile?.id;

      if (fileId) {
        // 2. Download contents
        const contentRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (contentRes.ok) {
          const remoteData = await contentRes.json();
          mergedPayload = {
            goals: mergeLists(goals, remoteData.goals || []),
            roadmaps: mergeLists(roadmaps, remoteData.roadmaps || []),
            roadmapNodes: mergeLists(roadmapNodes, remoteData.roadmapNodes || []),
            tasks: mergeLists(tasks, remoteData.tasks || []),
            projects: mergeLists(projects, remoteData.projects || []),
            projectMilestones: mergeLists(projectMilestones, remoteData.projectMilestones || []),
            learningItems: mergeLists(learningItems, remoteData.learningItems || []),
            notes: mergeLists(notes, remoteData.notes || []),
            journals: mergeLists(journals, remoteData.journals || []),
            habits: mergeLists(habits, remoteData.habits || []),
            habitLogs: mergeLists(habitLogs, remoteData.habitLogs || []),
            horizonGoals: mergeLists(horizonGoals, remoteData.horizonGoals || []),
            timetables: mergeLists(timetables, remoteData.timetables || []),
            timetableActivities: mergeLists(timetableActivities, remoteData.timetableActivities || []),
            weeklySchedules: mergeLists(weeklySchedules, remoteData.weeklySchedules || []),
            timetableOverrides: mergeLists(timetableOverrides, remoteData.timetableOverrides || []),
          };

          // Save locally
          saveAllLocal(
            mergedPayload.goals,
            mergedPayload.roadmaps,
            mergedPayload.roadmapNodes,
            mergedPayload.tasks,
            mergedPayload.projects,
            mergedPayload.projectMilestones,
            mergedPayload.learningItems,
            mergedPayload.notes,
            mergedPayload.journals,
            mergedPayload.habits,
            mergedPayload.habitLogs,
            new Date().toISOString(),
            mergedPayload.horizonGoals,
            mergedPayload.timetables,
            mergedPayload.timetableActivities,
            mergedPayload.weeklySchedules,
            mergedPayload.timetableOverrides
          );
        }
      }

      // 3. Upload/Update file content on Google Drive
      if (!fileId) {
        // Create file metadata first
        const metaRes = await fetch(`https://www.googleapis.com/drive/v3/files`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: "lifeos_backup.json",
            mimeType: "application/json",
          }),
        });
        if (!metaRes.ok) {
          throw new Error("Failed to create file on Google Drive");
        }
        const metaData = await metaRes.json();
        fileId = metaData.id;
      }

      // Upload media content (PATCH)
      const uploadRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(mergedPayload),
        }
      );

      if (!uploadRes.ok) {
        throw new Error("Failed to write data content to Google Drive");
      }

      setGoogleDriveConnected(true);
      setGoogleDriveSyncing(false);
      setSyncStatus("synced");
      setRetryCount(0);
    } catch (e: any) {
      console.error("Google Drive sync failed:", e);
      setGoogleDriveSyncError(e.message || "Google Drive sync error");
      setGoogleDriveSyncing(false);
      setSyncStatus("error");
    }
  }, [goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, horizonGoals, timetables, timetableActivities, weeklySchedules, timetableOverrides, timetableAssignments]);

  const syncWithBackendDb = useCallback(async () => {
    setSyncStatus("syncing");
    try {
      const requestPayload = {
        lastSyncTime: lastSyncTime || undefined,
        goals,
        roadmaps,
        roadmapNodes,
        tasks,
        projects,
        projectMilestones,
        learningItems,
        notes,
        journals,
        habits,
        habitLogs,
        timetables,
        timetableActivities,
        weeklySchedules,
        timetableOverrides,
        timetableAssignments,
      };

      const response = await syncWithServer(requestPayload);

      saveAllLocal(
        response.goals,
        response.roadmaps,
        response.roadmapNodes,
        response.tasks,
        response.projects,
        response.projectMilestones,
        response.learningItems,
        response.notes,
        response.journals,
        response.habits,
        response.habitLogs,
        response.syncTime,
        horizonGoals,
        response.timetables,
        response.timetableActivities,
        response.weeklySchedules,
        response.timetableOverrides,
        response.timetableAssignments
      );

      setSyncStatus("synced");
      setRetryCount(0);
      return true;
    } catch (e: any) {
      console.error("Backend sync failed:", e);
      setSyncStatus("error");
      return false;
    }
  }, [goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, horizonGoals, timetables, timetableActivities, weeklySchedules, timetableOverrides, timetableAssignments, lastSyncTime]);

  const connectGoogleDrive = useCallback((accessToken: string) => {
    localStorage.setItem("lifeos_google_access_token", accessToken);
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 1); // 1 hour token standard
    localStorage.setItem("lifeos_google_token_expiry", expiry.toISOString());
    setGoogleDriveConnected(true);
    syncWithGoogleDrive(accessToken);
  }, [syncWithGoogleDrive]);

  // Sync function
  const triggerSync = useCallback(async () => {
    setSyncStatus("syncing");
    let backendSuccess = false;

    // 1. Sync with LifeOS Backend if authenticated
    const accessToken = localStorage.getItem("lifeos_access_token");
    if (accessToken) {
      backendSuccess = await syncWithBackendDb();
    }

    // 2. Sync with Google Drive if connected
    const token = localStorage.getItem("lifeos_google_access_token");
    const expiryStr = localStorage.getItem("lifeos_google_token_expiry");

    if (token && expiryStr && new Date(expiryStr) > new Date()) {
      try {
        await syncWithGoogleDrive(token);
      } catch (e) {
        console.error("Google Drive sync failed:", e);
        if (!backendSuccess) {
          setSyncStatus("error");
        }
      }
    } else {
      setGoogleDriveConnected(false);
      if (backendSuccess) {
        setSyncStatus("synced");
      } else if (!accessToken) {
        setSyncStatus("idle");
      }
    }
  }, [syncWithBackendDb, syncWithGoogleDrive]);

  // CRUD Actions helper (saves locally and updates timestamps)
  const saveGoal = (goal: Goal) => {
    const updated = {
      ...goal,
      id: goal.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: goal.createdAt || new Date().toISOString(),
    };
    const newGoals = goals.some((g) => g.id === updated.id)
      ? goals.map((g) => (g.id === updated.id ? updated : g))
      : [...goals, updated];

    saveAllLocal(
      newGoals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveRoadmap = (roadmap: Roadmap, nodes: RoadmapNode[]) => {
    const updatedRoadmap = {
      ...roadmap,
      id: roadmap.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: roadmap.createdAt || new Date().toISOString(),
    };

    const newRoadmaps = roadmaps.some((r) => r.id === updatedRoadmap.id)
      ? roadmaps.map((r) => (r.id === updatedRoadmap.id ? updatedRoadmap : r))
      : [...roadmaps, updatedRoadmap];

    const updatedNodes = nodes.map((n) => ({
      ...n,
      id: n.id || crypto.randomUUID(),
      roadmapId: updatedRoadmap.id,
      updatedAt: new Date().toISOString(),
      createdAt: n.createdAt || new Date().toISOString(),
    }));

    // Remove old nodes of this roadmap and add the new ones
    const filteredNodes = roadmapNodes.filter((n) => n.roadmapId !== updatedRoadmap.id);
    const newNodes = [...filteredNodes, ...updatedNodes];

    saveAllLocal(
      goals,
      newRoadmaps,
      newNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveTask = (task: Task) => {
    const updated = {
      ...task,
      id: task.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: task.createdAt || new Date().toISOString(),
    };
    const newTasks = tasks.some((t) => t.id === updated.id)
      ? tasks.map((t) => (t.id === updated.id ? updated : t))
      : [...tasks, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      newTasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveProject = (project: Project, milestones: ProjectMilestone[]) => {
    const updatedProject = {
      ...project,
      id: project.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: project.createdAt || new Date().toISOString(),
    };

    const newProjects = projects.some((p) => p.id === updatedProject.id)
      ? projects.map((p) => (p.id === updatedProject.id ? updatedProject : p))
      : [...projects, updatedProject];

    const updatedMilestones = milestones.map((m) => ({
      ...m,
      id: m.id || crypto.randomUUID(),
      projectId: updatedProject.id,
      updatedAt: new Date().toISOString(),
      createdAt: m.createdAt || new Date().toISOString(),
    }));

    const filteredMilestones = projectMilestones.filter((m) => m.projectId !== updatedProject.id);
    const newMilestones = [...filteredMilestones, ...updatedMilestones];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      newProjects,
      newMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveLearningItem = (item: LearningItem) => {
    const updated = {
      ...item,
      id: item.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: item.createdAt || new Date().toISOString(),
    };
    const newLearning = learningItems.some((l) => l.id === updated.id)
      ? learningItems.map((l) => (l.id === updated.id ? updated : l))
      : [...learningItems, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      newLearning,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveHorizonGoal = (item: HorizonGoal) => {
    const updated = {
      ...item,
      id: item.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: item.createdAt || new Date().toISOString(),
    };
    const newHorizonGoals = horizonGoals.some((h) => h.id === updated.id)
      ? horizonGoals.map((h) => (h.id === updated.id ? updated : h))
      : [...horizonGoals, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      newHorizonGoals
    );
  };

  const saveNote = (note: Note) => {
    const updated = {
      ...note,
      id: note.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: note.createdAt || new Date().toISOString(),
    };
    const newNotes = notes.some((n) => n.id === updated.id)
      ? notes.map((n) => (n.id === updated.id ? updated : n))
      : [...notes, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      newNotes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveJournal = (journal: Journal) => {
    const updated = {
      ...journal,
      id: journal.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: journal.createdAt || new Date().toISOString(),
    };
    const newJournals = journals.some((j) => j.id === updated.id)
      ? journals.map((j) => (j.id === updated.id ? updated : j))
      : [...journals, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      newJournals,
      habits,
      habitLogs
    );
  };

  const saveHabit = (habit: Habit, logs?: HabitLog[]) => {
    const updatedHabit = {
      ...habit,
      id: habit.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: habit.createdAt || new Date().toISOString(),
    };

    const newHabits = habits.some((h) => h.id === updatedHabit.id)
      ? habits.map((h) => (h.id === updatedHabit.id ? updatedHabit : h))
      : [...habits, updatedHabit];

    let newLogs = habitLogs;
    if (logs) {
      const updatedLogs = logs.map((l) => ({
        ...l,
        id: l.id || crypto.randomUUID(),
        habitId: updatedHabit.id,
        updatedAt: new Date().toISOString(),
        createdAt: l.createdAt || new Date().toISOString(),
      }));

      const filteredLogs = habitLogs.filter((l) => l.habitId !== updatedHabit.id);
      newLogs = [...filteredLogs, ...updatedLogs];
    }

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      newHabits,
      newLogs
    );
  };

  const saveTimetable = (timetable: Timetable, activities: TimetableActivity[]) => {
    const updatedTimetable = {
      ...timetable,
      id: timetable.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: timetable.createdAt || new Date().toISOString(),
    };

    const newTimetables = timetables.some((t) => t.id === updatedTimetable.id)
      ? timetables.map((t) => (t.id === updatedTimetable.id ? updatedTimetable : t))
      : [...timetables, updatedTimetable];

    const updatedActivities = activities.map((act) => ({
      ...act,
      id: act.id || crypto.randomUUID(),
      timetableId: updatedTimetable.id,
      updatedAt: new Date().toISOString(),
      createdAt: act.createdAt || new Date().toISOString(),
    }));

    const filteredActivities = timetableActivities.filter((act) => act.timetableId !== updatedTimetable.id);
    const newActivities = [...filteredActivities, ...updatedActivities];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      newTimetables,
      newActivities
    );
  };

  const saveWeeklySchedule = (schedule: WeeklySchedule) => {
    const updated = {
      ...schedule,
      id: schedule.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: schedule.createdAt || new Date().toISOString(),
    };
    
    const filteredSchedules = weeklySchedules.filter((ws) => ws.dayOfWeek !== updated.dayOfWeek && ws.id !== updated.id);
    const newSchedules = [...filteredSchedules, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      newSchedules
    );
  };

  const saveTimetableOverride = (override: TimetableOverride) => {
    const updated = {
      ...override,
      id: override.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: override.createdAt || new Date().toISOString(),
    };

    const newOverrides = timetableOverrides.some((o) => o.id === updated.id || o.overrideDate === updated.overrideDate)
      ? timetableOverrides.map((o) => (o.id === updated.id || o.overrideDate === updated.overrideDate ? updated : o))
      : [...timetableOverrides, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      weeklySchedules,
      newOverrides
    );
  };

  const saveTimetableAssignment = (assignment: TimetableAssignment) => {
    const updated = {
      ...assignment,
      id: assignment.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      createdAt: assignment.createdAt || new Date().toISOString(),
    };

    const newAssignments = timetableAssignments.some((a) => a.id === updated.id)
      ? timetableAssignments.map((a) => (a.id === updated.id ? updated : a))
      : [...timetableAssignments, updated];

    saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      weeklySchedules,
      timetableOverrides,
      newAssignments
    );
  };

  const deleteEntity = (
    type: "goals" | "roadmaps" | "tasks" | "projects" | "learningItems" | "notes" | "journals" | "habits" | "horizonGoals" | "timetables" | "timetableOverrides" | "timetableAssignments",
    id: string
  ) => {
    if (type === "goals") saveAllLocal(goals.filter(g => g.id !== id), roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs);
    if (type === "roadmaps") saveAllLocal(goals, roadmaps.filter(r => r.id !== id), roadmapNodes.filter(n => n.roadmapId !== id), tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs);
    if (type === "tasks") saveAllLocal(goals, roadmaps, roadmapNodes, tasks.filter(t => t.id !== id), projects, projectMilestones, learningItems, notes, journals, habits, habitLogs);
    if (type === "projects") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects.filter(p => p.id !== id), projectMilestones.filter(m => m.projectId !== id), learningItems, notes, journals, habits, habitLogs);
    if (type === "learningItems") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems.filter(l => l.id !== id), notes, journals, habits, habitLogs);
    if (type === "notes") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes.filter(n => n.id !== id), journals, habits, habitLogs);
    if (type === "journals") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals.filter(j => j.id !== id), habits, habitLogs);
    if (type === "habits") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits.filter(h => h.id !== id), habitLogs.filter(l => l.habitId !== id));
    if (type === "horizonGoals") saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals.filter(h => h.id !== id));
    
    if (type === "timetables") {
      const newTimetables = timetables.filter((t) => t.id !== id);
      const newActivities = timetableActivities.filter((act) => act.timetableId !== id);
      const newSchedules = weeklySchedules.filter((ws) => ws.timetableId !== id);
      const newOverrides = timetableOverrides.filter((o) => o.timetableId !== id);
      const newAssignments = timetableAssignments.filter((a) => a.timetableId !== id);
      saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, newTimetables, newActivities, newSchedules, newOverrides, newAssignments);
    }
    if (type === "timetableOverrides") {
      const newOverrides = timetableOverrides.filter((o) => o.id !== id);
      saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, timetables, timetableActivities, weeklySchedules, newOverrides);
    }
    if (type === "timetableAssignments") {
      const newAssignments = timetableAssignments.filter((a) => a.id !== id);
      saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, timetables, timetableActivities, weeklySchedules, timetableOverrides, newAssignments);
    }
  };

  return {
    goals,
    roadmaps,
    roadmapNodes,
    tasks,
    projects,
    projectMilestones,
    learningItems,
    notes,
    journals,
    habits,
    habitLogs,
    horizonGoals,
    timetables,
    timetableActivities,
    weeklySchedules,
    timetableOverrides,
    timetableAssignments,
    syncStatus,
    lastSyncTime,
    retryCount,
    triggerSync,
    saveGoal,
    saveRoadmap,
    saveTask,
    saveProject,
    saveLearningItem,
    saveHorizonGoal,
    saveNote,
    saveJournal,
    saveHabit,
    saveTimetable,
    saveWeeklySchedule,
    saveTimetableOverride,
    saveTimetableAssignment,
    deleteEntity,
    googleDriveConnected,
    googleDriveSyncing,
    googleDriveSyncError,
    connectGoogleDrive,
  };
}
