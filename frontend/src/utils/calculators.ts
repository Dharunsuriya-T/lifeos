import type {
  Goal,
  Roadmap,
  RoadmapNode,
  Task,
  Project,
  ProjectMilestone,
  Habit,
  HabitLog,
  Journal,
  DashboardData,
  AnalyticsData,
  HorizonGoal,
  Timetable,
  TimetableAssignment,
} from '../types/lifeOs';

// Helper to validate standard YYYY-MM-DD date format with a 4-digit year limit
export const isValidDateStr = (dateStr: string | null | undefined): boolean => {
  if (!dateStr) return false;
  const cleanStr = dateStr.split('T')[0];
  const parts = cleanStr.split('-');
  if (parts.length !== 3) return false;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return false;
  // Year must be a 4-digit number (1000 - 2100)
  if (y < 1000 || y > 2100) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  const dObj = new Date(y, m - 1, d);
  return !isNaN(dObj.getTime()) && dObj.getFullYear() === y && dObj.getMonth() === m - 1 && dObj.getDate() === d;
};

// Helper to decrement dates
export const decrementDateStr = (dateStr: string, days: number): string => {
  if (!isValidDateStr(dateStr)) {
    return getLocalDateStr();
  }
  const cleanStr = dateStr.split('T')[0];
  const parts = cleanStr.split('-');
  const yyyyVal = Number(parts[0]);
  const mmVal = Number(parts[1]) - 1;
  const ddVal = Number(parts[2]);
  const d = new Date(yyyyVal, mmVal, ddVal);
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Helper to get local date string YYYY-MM-DD
export const getLocalDateStr = (d: Date = new Date()): string => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Helper to check if a date is within a date range inclusive
export const isDateInRange = (dateStr: string, startStr: string, endStr: string): boolean => {
  return dateStr >= startStr && dateStr <= endStr;
};

export function calculateNodeProgress(
  nodeId: string,
  roadmapNodes: RoadmapNode[],
  tasks: Task[],
  roadmaps: Roadmap[] = []
): number {
  // 1. Check if this node has a nested sub-roadmap
  const subRoadmap = roadmaps.find(r => r.parentRoadmapNodeId === nodeId);
  if (subRoadmap) {
    const subNodes = roadmapNodes.filter(n => n.roadmapId === subRoadmap.id);
    const subRootNodes = subNodes.filter(n => !n.parentNodeId);
    if (subRootNodes.length > 0) {
      const sumSubRootProgress = subRootNodes.reduce((sum, rn) => {
        return sum + calculateNodeProgress(rn.id, subNodes, tasks, roadmaps);
      }, 0);
      return Math.round(sumSubRootProgress / subRootNodes.length);
    }
    return 0;
  }

  // 2. Check if this node has child nodes in the same roadmap
  const childNodes = roadmapNodes.filter(n => n.parentNodeId === nodeId);
  if (childNodes.length > 0) {
    const sumProgress = childNodes.reduce((sum, child) => {
      return sum + calculateNodeProgress(child.id, roadmapNodes, tasks, roadmaps);
    }, 0);
    return Math.round(sumProgress / childNodes.length);
  }

  // 3. Leaf node: check tasks (subgoals + milestones + checklist items)
  const nodeTasks = tasks.filter(t => t.roadmapNodeId === nodeId);
  if (nodeTasks.length > 0) {
    const completed = nodeTasks.filter(t => t.status === 'DONE').length;
    return Math.round((completed / nodeTasks.length) * 100);
  }

  // 4. No children and no tasks: return based on status
  const node = roadmapNodes.find(n => n.id === nodeId);
  if (node) {
    if (node.status === 'COMPLETED') return 100;
    if (node.status === 'IN_PROGRESS') return 50;
  }
  return 0;
}

// 1. Goal Progress Calculation
export function calculateGoalProgress(
  goal: Goal,
  roadmaps: Roadmap[],
  roadmapNodes: RoadmapNode[],
  tasks: Task[]
): { progress: number; status: Goal['status'] } {
  // Only calculate based on root roadmaps (exclude nested sub-roadmaps)
  const linkedRoadmaps = roadmaps.filter(r => r.goalId === goal.id && !r.parentRoadmapNodeId);
  
  if (linkedRoadmaps.length > 0) {
    let totalRoadmapProgress = 0;
    let roadmapCount = 0;

    linkedRoadmaps.forEach(roadmap => {
      const nodes = roadmapNodes.filter(n => n.roadmapId === roadmap.id);
      const rootNodes = nodes.filter(n => !n.parentNodeId);

      if (rootNodes.length > 0) {
        const sumRootProgress = rootNodes.reduce((sum, rootNode) => {
          return sum + calculateNodeProgress(rootNode.id, roadmapNodes, tasks, roadmaps);
        }, 0);
        totalRoadmapProgress += sumRootProgress / rootNodes.length;
        roadmapCount++;
      }
    });

    if (roadmapCount > 0) {
      const finalProgress = Math.round(totalRoadmapProgress / roadmapCount);
      const status: Goal['status'] = finalProgress === 100 ? 'COMPLETED' : finalProgress > 0 ? 'IN_PROGRESS' : 'NOT_STARTED';
      return { progress: finalProgress, status };
    }
  }
  // Fallback to direct tasks if no roadmaps exist
  const directTasks = tasks.filter(t => t.goalId === goal.id);
  if (directTasks.length > 0) {
    const completed = directTasks.filter(t => t.status === 'DONE').length;
    const finalProgress = Math.round((completed / directTasks.length) * 100);
    const status: Goal['status'] = finalProgress === 100 ? 'COMPLETED' : finalProgress > 0 ? 'IN_PROGRESS' : 'NOT_STARTED';
    return { progress: finalProgress, status };
  }

  return { progress: goal.progressPercentage || 0, status: goal.status || 'NOT_STARTED' };
}

// Helper to calculate roadmap progress dynamically from hierarchy
export function calculateRoadmapProgress(
  roadmapId: string,
  roadmapNodes: RoadmapNode[],
  tasks: Task[],
  roadmaps: Roadmap[]
): number {
  const nodes = roadmapNodes.filter(n => n.roadmapId === roadmapId);
  const rootNodes = nodes.filter(n => !n.parentNodeId);
  if (rootNodes.length > 0) {
    const sumProgress = rootNodes.reduce((sum, rootNode) => {
      return sum + calculateNodeProgress(rootNode.id, roadmapNodes, tasks, roadmaps);
    }, 0);
    return Math.round(sumProgress / rootNodes.length);
  }
  return 0;
}

// 2. Habit Streak Calculation
export function calculateHabitStreak(habitId: string, habitLogs: HabitLog[]): number {
  const completedLogs = Array.from(
    new Set(
      habitLogs
        .filter(log => log.habitId === habitId && log.isCompleted)
        .map(log => log.completedDate)
    )
  ).sort((a, b) => b.localeCompare(a)); // Sort descending

  if (completedLogs.length === 0) return 0;

  const todayStr = getLocalDateStr();
  const yesterdayStr = decrementDateStr(todayStr, 1);

  let expected = todayStr;
  if (completedLogs[0] !== todayStr) {
    if (completedLogs[0] === yesterdayStr) {
      expected = yesterdayStr;
    } else {
      return 0;
    }
  }

  let streak = 0;
  for (const logDate of completedLogs) {
    if (logDate === expected) {
      streak++;
      expected = decrementDateStr(expected, 1);
    } else if (logDate < expected) {
      break;
    }
  }
  return streak;
}

// 3. DashboardData Calculation
export function calculateDashboardData(
  goals: Goal[],
  roadmaps: Roadmap[],
  roadmapNodes: RoadmapNode[],
  tasks: Task[],
  projects: Project[],
  _projectMilestones: ProjectMilestone[],
  habits: Habit[],
  habitLogs: HabitLog[],
  journals: Journal[]
): DashboardData {
  const todayStr = getLocalDateStr();

  // 1. todayTasksCount: t.dueDate <= today and t.status !== 'DONE'
  const todayTasksCount = tasks.filter(t => {
    if (!t.dueDate) return false;
    const taskDate = t.dueDate.split('T')[0];
    return taskDate <= todayStr && t.status !== 'DONE';
  }).length;

  // 2. completedTasksToday: t.status === 'DONE' and t.updatedAt is today
  const completedTasksToday = tasks.filter(t => {
    if (t.status !== 'DONE' || !t.updatedAt) return false;
    return t.updatedAt.startsWith(todayStr);
  }).length;

  // 3. activeGoalsCount: status !== 'COMPLETED'
  const computedGoals = goals.map(g => {
    const { progress, status } = calculateGoalProgress(g, roadmaps, roadmapNodes, tasks);
    return { ...g, progressPercentage: progress, status };
  });
  const activeGoalsCount = computedGoals.filter(g => g.status !== 'COMPLETED').length;

  // 4. averageGoalProgress: average of all goals
  const averageGoalProgress = computedGoals.length === 0
    ? 0
    : Math.round(computedGoals.reduce((sum, g) => sum + g.progressPercentage, 0) / computedGoals.length);

  // 5. habitCompletionRate: (completed habits today / total habits) * 100
  const totalHabits = habits.length;
  let habitCompletionRate = 0;
  if (totalHabits > 0) {
    const completedToday = habits.filter(h =>
      habitLogs.some(log => log.habitId === h.id && log.completedDate === todayStr && log.isCompleted)
    ).length;
    habitCompletionRate = Math.round((completedToday / totalHabits) * 100);
  }

  // 6. journalStreak
  const journalDates = Array.from(new Set(journals.map(j => j.entryDate))).sort((a, b) => b.localeCompare(a));
  let journalStreak = 0;
  if (journalDates.length > 0) {
    const yesterdayStr = decrementDateStr(todayStr, 1);
    let expected = todayStr;
    if (journalDates[0] !== todayStr) {
      if (journalDates[0] === yesterdayStr) {
        expected = yesterdayStr;
      } else {
        expected = ''; // streak is 0
      }
    }

    if (expected) {
      for (const jDate of journalDates) {
        if (jDate === expected) {
          journalStreak++;
          expected = decrementDateStr(expected, 1);
        } else if (jDate < expected) {
          break;
        }
      }
    }
  }

  // 7. activeProjectsCount
  const activeProjectsCount = projects.filter(p => p.status !== 'COMPLETED').length;

  // 8. upcomingDeadlines
  const nextWeekStr = decrementDateStr(todayStr, -7);
  const upcomingDeadlines: DashboardData['upcomingDeadlines'] = [];

  // Tasks
  tasks.forEach(t => {
    if (t.dueDate && t.status !== 'DONE') {
      const dDate = t.dueDate.split('T')[0];
      if (dDate >= todayStr && dDate <= nextWeekStr) {
        upcomingDeadlines.push({
          title: t.title,
          type: 'TASK',
          deadline: t.dueDate,
        });
      }
    }
  });

  // Projects
  projects.forEach(p => {
    if (p.deadline && p.status !== 'COMPLETED') {
      const dDate = p.deadline.split('T')[0];
      if (dDate >= todayStr && dDate <= nextWeekStr) {
        upcomingDeadlines.push({
          title: p.title,
          type: 'PROJECT',
          deadline: p.deadline,
        });
      }
    }
  });

  // Roadmap Nodes
  roadmapNodes.forEach(rn => {
    if (rn.deadline && rn.status !== 'COMPLETED') {
      const dDate = rn.deadline.split('T')[0];
      if (dDate >= todayStr && dDate <= nextWeekStr) {
        upcomingDeadlines.push({
          title: rn.title,
          type: 'ROADMAP_NODE',
          deadline: rn.deadline,
        });
      }
    }
  });

  upcomingDeadlines.sort((a, b) => a.deadline.localeCompare(b.deadline));

  return {
    todayTasksCount,
    completedTasksToday,
    activeGoalsCount,
    averageGoalProgress,
    habitCompletionRate,
    journalStreak,
    activeProjectsCount,
    upcomingDeadlines: upcomingDeadlines.slice(0, 5)
  };
}

// 4. AnalyticsData Calculation
export function calculateAnalyticsData(
  goals: Goal[],
  roadmaps: Roadmap[],
  roadmapNodes: RoadmapNode[],
  tasks: Task[],
  _projects: Project[],
  _projectMilestones: ProjectMilestone[],
  habits: Habit[],
  habitLogs: HabitLog[],
  journals: Journal[],
  horizonGoals: HorizonGoal[]
): AnalyticsData {
  const todayStr = getLocalDateStr();

  // Helper to calculate Growth Score for a given time window
  const getGrowthScoreForPeriod = (endDay: string): number => {
    const startDay = decrementDateStr(endDay, 6); // 7-day window

    // 1. Habit score
    let habitScore = 0;
    let habitActive = false;
    const activeHabits = habits.filter(h => !h.createdAt || h.createdAt.split('T')[0] <= endDay);
    if (activeHabits.length > 0) {
      habitActive = true;
      const totalPossible = activeHabits.length * 7;
      const actualCompletions = activeHabits.reduce((sum, h) => {
        return sum + habitLogs.filter(l => l.habitId === h.id && l.isCompleted && isDateInRange(l.completedDate, startDay, endDay)).length;
      }, 0);
      habitScore = (actualCompletions / totalPossible) * 100;
    }

    // 2. Task score
    let taskScore = 0;
    let taskActive = false;
    const activeTasks = tasks.filter(t => !t.createdAt || t.createdAt.split('T')[0] <= endDay);
    if (activeTasks.length > 0) {
      taskActive = true;
      const completed = activeTasks.filter(t => t.status === 'DONE' && (!t.updatedAt || t.updatedAt.split('T')[0] <= endDay)).length;
      taskScore = (completed / activeTasks.length) * 100;
    }

    // 3. Journal score
    let journalScore = 0;
    let journalActive = false;
    const activeJournals = journals.filter(j => !j.createdAt || j.createdAt.split('T')[0] <= endDay);
    if (activeJournals.length > 0) {
      journalActive = true;
      const journalsCount = activeJournals.filter(j => isDateInRange(j.entryDate, startDay, endDay)).length;
      journalScore = Math.min(100, (journalsCount / 7) * 100);
    }

    // 4. Horizon goals score
    let horizonScore = 0;
    let horizonActive = false;
    const activeHorizon = horizonGoals.filter(g => !g.createdAt || g.createdAt.split('T')[0] <= endDay);
    if (activeHorizon.length > 0) {
      horizonActive = true;
      const completed = activeHorizon.filter(g => g.status === 'DONE' && (!g.updatedAt || g.updatedAt.split('T')[0] <= endDay)).length;
      horizonScore = (completed / activeHorizon.length) * 100;
    }

    let sumWeights = 0;
    let weightedScoreSum = 0;

    if (habitActive) {
      sumWeights += 0.40;
      weightedScoreSum += habitScore * 0.40;
    }
    if (taskActive) {
      sumWeights += 0.25;
      weightedScoreSum += taskScore * 0.25;
    }
    if (journalActive) {
      sumWeights += 0.15;
      weightedScoreSum += journalScore * 0.15;
    }
    if (horizonActive) {
      sumWeights += 0.20;
      weightedScoreSum += horizonScore * 0.20;
    }

    if (sumWeights === 0) {
      return 0;
    }

    return Math.max(0, Math.min(100, Math.round(weightedScoreSum / sumWeights)));
  };

  const growthScore = getGrowthScoreForPeriod(todayStr);

  // Goal Completion Estimates
  const goalEstimatedCompletionDays: Record<string, number> = {};
  goals.forEach(goal => {
    const { status } = calculateGoalProgress(goal, roadmaps, roadmapNodes, tasks);
    if (status === 'COMPLETED') {
      goalEstimatedCompletionDays[goal.title] = 0;
      return;
    }

    const goalTasks = tasks.filter(t => t.goalId === goal.id);
    if (goalTasks.length === 0) {
      goalEstimatedCompletionDays[goal.title] = 30; // Default placeholder for no tasks
      return;
    }

    const completed = goalTasks.filter(t => t.status === 'DONE').length;
    const remaining = goalTasks.length - completed;
    if (remaining === 0) {
      goalEstimatedCompletionDays[goal.title] = 0;
      return;
    }

    // Task completions in the last 14 days
    const last14DaysLimit = decrementDateStr(todayStr, 14);
    const completedInLast14 = goalTasks.filter(t =>
      t.status === 'DONE' && (t.updatedAt || t.createdAt) && (t.updatedAt || t.createdAt)!.split('T')[0] >= last14DaysLimit
    ).length;

    let tasksPerDay = completedInLast14 / 14;
    if (tasksPerDay <= 0) {
      tasksPerDay = 0.1; // Default to 1 task per 10 days
    }

    goalEstimatedCompletionDays[goal.title] = Math.ceil(remaining / tasksPerDay);
  });

  // Growth Trends
  const growthTrends = [];
  for (let i = 5; i >= 0; i--) {
    const label = i === 0 ? 'This Wk' : `Wk -${i}`;
    const dateAtWk = decrementDateStr(todayStr, i * 7);
    growthTrends.push({
      weekLabel: label,
      score: getGrowthScoreForPeriod(dateAtWk),
    });
  }

  // Reflection Insights
  const reflectionInsights: string[] = [];
  reflectionInsights.push(`Your composite Growth Score is ${growthScore}% this week. You are making steady progress.`);

  // Habit insights
  if (habits.length > 0) {
    const startDay = decrementDateStr(todayStr, 6);
    const actualCompletions = habits.reduce((sum, h) => {
      return sum + habitLogs.filter(l => l.habitId === h.id && l.isCompleted && isDateInRange(l.completedDate, startDay, todayStr)).length;
    }, 0);
    const habitRate = Math.round((actualCompletions / (habits.length * 7)) * 100);

    if (habitRate > 80) {
      reflectionInsights.push(`Excellent habit consistency! You completed ${habitRate}% of your habits this week.`);
    } else {
      reflectionInsights.push(`Increasing your daily habit completions (${habitRate}% currently) can significantly accelerate your growth score.`);
    }
  } else {
    reflectionInsights.push(`Try defining some daily habits to establish consistency and structure in your routine.`);
  }

  // Journal insights
  const journalCountLast7Days = journals.filter(j => isDateInRange(j.entryDate, decrementDateStr(todayStr, 6), todayStr)).length;
  if (journalCountLast7Days >= 5) {
    reflectionInsights.push(`High reflection rate: You journaled ${journalCountLast7Days} times in the last 7 days. This contributes to high emotional self-awareness.`);
  } else {
    reflectionInsights.push(`Try journaling at least 3 times a week (currently ${journalCountLast7Days} times) to build reflection insights.`);
  }

  // Mood insight
  if (journals.length > 0) {
    const moodSum = journals.reduce((sum, j) => {
      const parsedVal = parseFloat(j.mood || '3');
      return sum + (isNaN(parsedVal) ? 3 : parsedVal);
    }, 0);
    const avgMood = moodSum / journals.length;
    reflectionInsights.push(`Your average mood score is ${isNaN(avgMood) ? '3.0' : avgMood.toFixed(1)}/5. Streaks are stable.`);
  }

  return {
    growthScore,
    goalEstimatedCompletionDays,
    growthTrends,
    reflectionInsights,
  };
}

export function getActiveScheduleProfile(
  assignments: TimetableAssignment[],
  profiles: Timetable[],
  dateStr: string
): Timetable | null {
  if (!profiles || profiles.length === 0) return null;

  // 1. Explicit range match
  const activeAssignments = (assignments || []).filter(a => {
    return a && a.startDate && dateStr >= a.startDate && (!a.endDate || dateStr <= a.endDate);
  });

  if (activeAssignments.length > 0) {
    // Sort assignments prioritising:
    // 1. Finite range (a.endDate is not empty) over indefinite range (a.endDate is empty)
    // 2. Later startDate over earlier startDate
    // 3. Later createdAt/id as tie-breaker
    activeAssignments.sort((a, b) => {
      const aIsFinite = !!(a && a.endDate);
      const bIsFinite = !!(b && b.endDate);
      if (aIsFinite && !bIsFinite) return -1;
      if (!aIsFinite && bIsFinite) return 1;

      const aStart = (a && a.startDate) || '';
      const bStart = (b && b.startDate) || '';
      // Later startDate first
      if (aStart !== bStart) {
        return bStart.localeCompare(aStart);
      }

      // Tie breaker: later createdAt first
      const aTime = (a && a.createdAt) || '';
      const bTime = (b && b.createdAt) || '';
      return bTime.localeCompare(aTime);
    });

    const activeAss = activeAssignments[0];
    const matchedProfile = (profiles || []).find(p => p && p.id === activeAss.timetableId);
    if (matchedProfile) return matchedProfile;
  }

  // 2. Automatic Continuation fallback:
  // Find the most recent assignment that started on/before dateStr
  const pastAssignments = (assignments || []).filter(a => a && a.startDate && dateStr >= a.startDate);
  if (pastAssignments.length > 0) {
    pastAssignments.sort((a, b) => {
      const aStart = (a && a.startDate) || '';
      const bStart = (b && b.startDate) || '';
      if (aStart !== bStart) {
        return bStart.localeCompare(aStart); // Latest startDate first
      }
      const aTime = (a && a.createdAt) || '';
      const bTime = (b && b.createdAt) || '';
      return bTime.localeCompare(aTime);
    });

    const matchedProfile = (profiles || []).find(p => p && p.id === pastAssignments[0].timetableId);
    if (matchedProfile) return matchedProfile;
  }

  // Fallback to first profile
  return profiles[0] || null;
}

export function getContrastTextColor(bgColorHex: string, defaultText: string = "var(--text)"): string {
  if (!bgColorHex) return defaultText;
  if (bgColorHex.startsWith("var(") || bgColorHex.startsWith("rgba")) {
    return defaultText;
  }
  const color = bgColorHex.replace("#", "");
  if (color.length !== 6) return defaultText;
  
  const r = parseInt(color.substring(0, 2), 16);
  const g = parseInt(color.substring(2, 4), 16);
  const b = parseInt(color.substring(4, 6), 16);
  
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 128 ? "#000000" : "#ffffff";
}
