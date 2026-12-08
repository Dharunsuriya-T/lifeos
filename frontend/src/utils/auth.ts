const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";

export const saveTokens = (accessToken: string, refreshToken: string) => {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

export const getAccessToken = () => localStorage.getItem(ACCESS_TOKEN_KEY);

export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);

export const clearTokens = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

export const clearSessionAndUserData = () => {
  clearTokens();
  // Clear all cached database and session keys
  const keysToRemove = [
    "lifeos_last_sync_time",
    "lifeos_goals",
    "lifeos_tasks",
    "lifeos_notes",
    "lifeos_journals",
    "lifeos_habits",
    "lifeos_habit_logs",
    "lifeos_roadmaps",
    "lifeos_roadmap_nodes",
    "lifeos_projects",
    "lifeos_project_milestones",
    "lifeos_learning_items",
    "lifeos_timetables",
    "lifeos_timetable_activities",
    "lifeos_weekly_schedules",
    "lifeos_timetable_overrides",
    "lifeos_google_access_token",
    "lifeos_google_token_expiry",
    "lifeos_custom_categories",
    "lifeos_notifications",
    "active_manual_timetable_id",
    "lifeos_timetable_assignments",
    "lifeos_deleted_entities"
  ];
  keysToRemove.forEach(key => localStorage.removeItem(key));
};
