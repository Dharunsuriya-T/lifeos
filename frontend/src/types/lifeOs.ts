export type GoalPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type GoalStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface Goal {
  id: string;
  title: string;
  description: string;
  priority: GoalPriority;
  status: GoalStatus;
  progressPercentage: number;
  targetDate?: string;
  lifeArea: string;
  motivation: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Roadmap {
  id: string;
  goalId?: string;
  parentRoadmapNodeId?: string;
  title: string;
  description: string;
  isTemplate: boolean;
  isPublic: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type RoadmapNodeStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface RoadmapNode {
  id: string;
  roadmapId: string;
  parentNodeId?: string;
  title: string;
  description: string;
  resources: string;
  status: RoadmapNodeStatus;
  orderIndex: number;
  deadline?: string;
  progress: number;
  createdAt?: string;
  updatedAt?: string;
}

export type ProjectStatus = 'PLANNING' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD';

export interface Project {
  id: string;
  goalId?: string;
  title: string;
  description: string;
  status: ProjectStatus;
  deadline?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  isCompleted: boolean;
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type LearningType = 'COURSE' | 'BOOK' | 'CERTIFICATION' | 'TOPIC' | 'RESOURCE';
export type LearningStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface LearningItem {
  id: string;
  goalId?: string;
  roadmapNodeId?: string;
  title: string;
  description: string;
  type: LearningType;
  status: LearningStatus;
  progressPercentage: number;
  totalLessonsPages?: number;
  completedLessonsPages?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BACKLOG';

export interface Task {
  id: string;
  goalId?: string;
  projectId?: string;
  roadmapNodeId?: string;
  title: string;
  description: string;
  dueDate?: string;
  priority: TaskPriority;
  status: TaskStatus;
  isRecurring: boolean;
  recurrencePattern?: string;
  parentTaskId?: string;
  estimatedTime: number;
  actualTime: number;
  lifeArea: string;
  dependencyIds?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type HorizonPeriod = "WEEKLY" | "MONTHLY" | "YEARLY";

export interface HorizonGoal {
  id: string;
  goalId?: string; // Optional link to main Goal
  title: string;
  period: HorizonPeriod;
  status: "TODO" | "DONE";
  targetDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Note {
  id: string;
  goalId?: string;
  taskId?: string;
  projectId?: string;
  roadmapNodeId?: string;
  learningItemId?: string;
  title: string;
  content: string;
  category: string;
  isArchived: boolean;
  isPinned: boolean;
  isFavorite: boolean;
  tags?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Journal {
  id: string;
  entryDate: string; // YYYY-MM-DD
  wins: string;
  challenges: string;
  lessonsLearned: string;
  gratitude: string;
  mood: string;
  energyLevel: string;
  title?: string;
  isArchived: boolean;
  tags?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type HabitFrequency = 'DAILY' | 'WEEKLY';

export interface Habit {
  id: string;
  title: string;
  description: string;
  frequency: HabitFrequency;
  streak: number;
  category?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  completedDate: string; // YYYY-MM-DD
  isCompleted: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Timetable {
  id: string;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  isArchived: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface TimetableActivity {
  id: string;
  timetableId: string;
  dayOfWeek: number; // 1=Mon to 7=Sun
  title: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  notes?: string;
  color: string;
  repeatSettings?: string;
  reminderOffset?: number;
  isFreeTime?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WeeklySchedule {
  id: string;
  dayOfWeek: number;
  timetableId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TimetableOverride {
  id: string;
  overrideDate: string; // YYYY-MM-DD
  timetableId?: string;
  customActivities?: string; // JSON string of custom activities
  createdAt?: string;
  updatedAt?: string;
}

export interface TimetableAssignment {
  id: string;
  timetableId: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (optional, undefined means indefinite)
  createdAt?: string;
  updatedAt?: string;
}

export type SyncEntityType =
  | 'GOAL'
  | 'ROADMAP'
  | 'ROADMAP_NODE'
  | 'PROJECT'
  | 'PROJECT_MILESTONE'
  | 'LEARNING_ITEM'
  | 'TASK'
  | 'NOTE'
  | 'JOURNAL'
  | 'HABIT'
  | 'HABIT_LOG'
  | 'TIMETABLE'
  | 'TIMETABLE_ACTIVITY'
  | 'WEEKLY_SCHEDULE'
  | 'TIMETABLE_OVERRIDE'
  | 'TIMETABLE_ASSIGNMENT';

export interface SyncDeletion {
  entityType: SyncEntityType;
  entityId: string;
  deletedAt: string;
}

export interface SyncRequest {
  lastSyncTime?: string;
  goals: Goal[];
  roadmaps: Roadmap[];
  roadmapNodes: RoadmapNode[];
  tasks: Task[];
  projects: Project[];
  projectMilestones: ProjectMilestone[];
  learningItems: LearningItem[];
  notes: Note[];
  journals: Journal[];
  habits: Habit[];
  habitLogs: HabitLog[];
  timetables: Timetable[];
  timetableActivities: TimetableActivity[];
  weeklySchedules: WeeklySchedule[];
  timetableOverrides: TimetableOverride[];
  timetableAssignments: TimetableAssignment[];
  deletions?: SyncDeletion[];
}

export interface SyncResponse {
  syncTime: string;
  goals: Goal[];
  roadmaps: Roadmap[];
  roadmapNodes: RoadmapNode[];
  tasks: Task[];
  projects: Project[];
  projectMilestones: ProjectMilestone[];
  learningItems: LearningItem[];
  notes: Note[];
  journals: Journal[];
  habits: Habit[];
  habitLogs: HabitLog[];
  timetables: Timetable[];
  timetableActivities: TimetableActivity[];
  weeklySchedules: WeeklySchedule[];
  timetableOverrides: TimetableOverride[];
  timetableAssignments: TimetableAssignment[];
  deletions?: SyncDeletion[];
}

export interface DashboardData {
  todayTasksCount: number;
  completedTasksToday: number;
  activeGoalsCount: number;
  averageGoalProgress: number;
  habitCompletionRate: number;
  journalStreak: number;
  activeProjectsCount: number;
  upcomingDeadlines: Array<{
    title: string;
    type: 'TASK' | 'PROJECT' | 'ROADMAP_NODE';
    deadline: string;
  }>;
}

export interface AnalyticsData {
  growthScore: number;
  goalEstimatedCompletionDays: Record<string, number>;
  growthTrends: Array<{
    weekLabel: string;
    score: number;
  }>;
  reflectionInsights: string[];
}
