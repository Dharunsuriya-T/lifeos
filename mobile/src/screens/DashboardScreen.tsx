import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Share, Modal, Image } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Task, Journal, Timetable, TimetableActivity } from '../types/lifeOs';
import { calculateDashboardData, getActiveScheduleProfile, getLocalDateStr } from '../utils/calculators';
import { useTheme } from '../hooks/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Props {
  sync: any;
  onNavigate: (screen: string, params?: any) => void;
  navigation: any;
}

export default function DashboardScreen({ sync, onNavigate }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [quickWin, setQuickWin] = useState('');
  const [quickWinSaved, setQuickWinSaved] = useState(false);
  const [wrappedVisible, setWrappedVisible] = useState(false);

  const [newTargetTitle, setNewTargetTitle] = useState('');
  const [newTargetPeriod, setNewTargetPeriod] = useState<'WEEKLY' | 'MONTHLY' | 'YEARLY'>('WEEKLY');
  const [newTargetGoalId, setNewTargetGoalId] = useState('');

  const {
    goals,
    roadmaps,
    roadmapNodes,
    tasks,
    projects,
    projectMilestones,
    habits,
    habitLogs,
    journals,
    horizonGoals,
    saveHorizonGoal,
    syncStatus,
    triggerSync,
    saveTask,
    saveJournal,
    timetables = [],
    timetableActivities = [],
    timetableAssignments = [],
  } = sync;

  // Active Schedule Profile calculations
  const todayDateStr = getLocalDateStr();
  const todayDayNum = useMemo(() => {
    let d = new Date().getDay();
    return d === 0 ? 7 : d;
  }, []);

  const activeProfile = useMemo(() => {
    return getActiveScheduleProfile(timetableAssignments, timetables, todayDateStr);
  }, [timetableAssignments, timetables, todayDateStr]);

  const todayEvents = useMemo(() => {
    if (!activeProfile) return [];
    return timetableActivities
      .filter((act: TimetableActivity) => act.timetableId === activeProfile.id)
      .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));
  }, [activeProfile, timetableActivities]);

  const { currentEvent, nextEvent } = useMemo(() => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMin = now.getMinutes();
    const currentMins = currentHour * 60 + currentMin;

    let current: TimetableActivity | null = null;
    let next: TimetableActivity | null = null;

    const timeToMins = (tStr: string) => {
      const [h, m] = tStr.split(':').map(Number);
      return h * 60 + m;
    };

    for (const ev of todayEvents) {
      const start = timeToMins(ev.startTime);
      const end = timeToMins(ev.endTime);
      if (currentMins >= start && currentMins < end) {
        current = ev;
      } else if (start > currentMins && (!next || start < timeToMins(next.startTime))) {
        next = ev;
      }
    }

    return { currentEvent: current, nextEvent: next };
  }, [todayEvents]);

  const handleAddTarget = () => {
    if (!newTargetTitle.trim()) return;
    saveHorizonGoal({
      id: 'horizon_' + Math.random().toString(36).substr(2, 9),
      title: newTargetTitle.trim(),
      period: newTargetPeriod,
      status: 'TODO',
      goalId: newTargetGoalId || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setNewTargetTitle('');
    setNewTargetGoalId('');
  };

  const dbData = calculateDashboardData(
    goals,
    roadmaps,
    roadmapNodes,
    tasks,
    projects,
    projectMilestones,
    habits,
    habitLogs,
    journals
  );

  const handleToggleTask = (task: Task) => {
    saveTask({
      ...task,
      status: task.status === 'DONE' ? 'TODO' : 'DONE',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveQuickWin = () => {
    if (!quickWin.trim()) return;
    const today = new Date().toISOString().split('T')[0];
    const existingJournal = journals.find((j: Journal) => j.entryDate === today);
    
    const journalData: Journal = {
      id: existingJournal?.id || 'journal_' + Math.random().toString(36).substr(2, 9),
      entryDate: today,
      wins: existingJournal?.wins 
        ? `${existingJournal.wins}\n- ${quickWin}` 
        : `- ${quickWin}`,
      challenges: existingJournal?.challenges || '',
      lessonsLearned: existingJournal?.lessonsLearned || '',
      gratitude: existingJournal?.gratitude || '',
      mood: existingJournal?.mood || '4',
      energyLevel: existingJournal?.energyLevel || '4',
      isArchived: existingJournal?.isArchived || false,
    };

    saveJournal(journalData);
    setQuickWin('');
    setQuickWinSaved(true);
    setTimeout(() => setQuickWinSaved(false), 3000);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todayTasksListRaw = tasks.filter(
    (t: Task) => (!t.dueDate || t.dueDate.startsWith(todayStr)) && t.status !== 'DONE'
  );
  const priorityOrder: Record<string, number> = { HIGH: 1, MEDIUM: 2, LOW: 3 };
  const todayTasksList = [...todayTasksListRaw].sort((a, b) => {
    const pA = priorityOrder[a.priority] || 2;
    const pB = priorityOrder[b.priority] || 2;
    return pA - pB;
  });


  const getSyncLabel = () => {
    if (syncStatus === 'syncing') return 'Synchronizing...';
    if (syncStatus === 'synced') return 'Synced with server';
    if (syncStatus === 'error') return 'Offline mode';
    return 'Local Changes';
  };

  const getWeekRange = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 7);
    return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  const getWrappedStats = () => {
    const now = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    // 1. Journal Wins & Lessons
    const weeklyJournals = journals.filter((j: any) => {
      const entryDate = new Date(j.entryDate);
      return entryDate >= sevenDaysAgo && entryDate <= now;
    });

    const winsList = weeklyJournals.map((j: any) => j.wins).filter(Boolean);
    const lessonsList = weeklyJournals.map((j: any) => j.lessonsLearned).filter(Boolean);
    const gratitudeList = weeklyJournals.map((j: any) => j.gratitude).filter(Boolean);

    // 2. Tasks completed
    const completedTasksCount = tasks.filter((t: any) => {
      if (t.status !== "DONE") return false;
      if (!t.updatedAt) return true;
      const completedDate = new Date(t.updatedAt);
      return completedDate >= sevenDaysAgo && completedDate <= now;
    }).length;

    // 3. Habits stats
    const weeklyLogs = habitLogs.filter((l: any) => {
      const logDate = new Date(l.completedDate);
      return logDate >= sevenDaysAgo && logDate <= now;
    });
    const completedHabitsCount = weeklyLogs.filter((l: any) => l.isCompleted).length;
    const totalLogsCount = weeklyLogs.length;
    const habitCompletionRate = totalLogsCount > 0 ? Math.round((completedHabitsCount / totalLogsCount) * 100) : 0;

    return {
      wins: winsList.length > 0 ? winsList : ["Self-reflection and continuous tracking"],
      lessons: lessonsList.length > 0 ? lessonsList : ["Patience and consistent effort are key to progress"],
      gratitude: gratitudeList.length > 0 ? gratitudeList : ["My health, career journey, and personal growth"],
      completedTasksCount,
      habitCompletionRate,
      weekRange: getWeekRange()
    };
  };

  const handleShareReport = (stats: any) => {
    const text = `WEEKLY GROWTH WRAPPED
Date Range: ${stats.weekRange}

Key Metrics:
- Tasks Completed: ${stats.completedTasksCount}
- Habit Completion Rate: ${stats.habitCompletionRate}%

Biggest Wins:
${stats.wins.map((w: string) => `- ${w}`).join("\n")}

Lessons Learned:
${stats.lessons.map((l: string) => `- ${l}`).join("\n")}

Gratitude:
${stats.gratitude.map((g: string) => `- ${g}`).join("\n")}

Powered by Crow`;

    Share.share({ message: text });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Brand Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Image
            source={require('../../assets/logo.png')}
            style={{ width: 28, height: 28, borderRadius: 7 }}
          />
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.5 }}>Crow</Text>
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.welcomeText, { color: colors.text }]}>Welcome Back</Text>
            <Text style={[styles.subtext, { color: colors.textMuted }]}>Here is your growth overview today.</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity 
              style={[
                styles.syncButton,
                { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
                syncStatus === 'syncing' && styles.syncing,
                syncStatus === 'synced' && styles.synced,
                syncStatus === 'error' && styles.syncError
              ]}
              onPress={triggerSync}
            >
              <Text style={[styles.syncButtonText, { color: colors.textMuted }]}>{getSyncLabel()}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: 1,
                borderColor: colors.surfaceBorder,
                backgroundColor: colors.surface,
                justifyContent: 'center',
                alignItems: 'center'
              }}
              onPress={() => onNavigate('Settings')}
            >
              <Svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth="2.5">
                <Circle cx="12" cy="12" r="3" />
                <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Schedule Profile Card */}
        {activeProfile ? (
          <TouchableOpacity 
            style={[styles.profileCard, { borderLeftColor: activeProfile.color || colors.primary }]}
            onPress={() => onNavigate('Timetable')}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.profileCardLabel}>Active Routine</Text>
                <View style={[styles.profileCardBadge, { backgroundColor: (activeProfile.color || colors.primary) + '15' }]}>
                  <Text style={[styles.profileCardBadgeText, { color: activeProfile.color || colors.primary }]}>
                    {activeProfile.name}
                  </Text>
                </View>
              </View>
              <Text style={styles.profileCardTitle}>
                {currentEvent ? `Currently: ${currentEvent.title}` : 'Currently: Free Time'}
              </Text>
              <Text style={styles.profileCardTime}>
                {currentEvent ? `${currentEvent.startTime} - ${currentEvent.endTime}` : 'No scheduled activity'}
              </Text>
            </View>

            <View style={styles.profileCardDivider} />

            <View style={{ width: '40%' }}>
              <Text style={styles.profileCardLabel}>Up Next</Text>
              <Text style={styles.profileCardNextTitle} numberOfLines={1}>
                {nextEvent ? nextEvent.title : 'End of Schedule'}
              </Text>
              <Text style={styles.profileCardNextTime}>
                {nextEvent ? `Starts at ${nextEvent.startTime}` : 'No more events'}
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Weekly Wrapped Callout Banner */}
        <View style={styles.wrappedBanner}>
          <Text style={styles.wrappedBannerText}>Ready to see this week's growth index?</Text>
          <TouchableOpacity style={styles.wrappedBannerBtn} onPress={() => setWrappedVisible(true)}>
            <Text style={styles.wrappedBannerBtnText}>Weekly Wrapped</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsGrid}>
          <TouchableOpacity style={styles.statCard} onPress={() => onNavigate('Goals')}>
            <Text style={styles.statLabel}>Goals Active</Text>
            <View style={styles.statValueRow}>
              <Text style={styles.statValue}>{dbData.activeGoalsCount}</Text>
              <Text style={styles.statSubValue}>avg {dbData.averageGoalProgress}%</Text>
            </View>
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBar, { width: `${dbData.averageGoalProgress}%` }]} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.statCard} onPress={() => onNavigate('Tasks')}>
            <Text style={styles.statLabel}>Today's Tasks</Text>
            <Text style={styles.statValue}>{dbData.todayTasksCount}</Text>
            <Text style={styles.statSubText}>{dbData.completedTasksToday} completed today</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.statCard} onPress={() => onNavigate('Reflections', { subTab: 'HABITS' })}>
            <Text style={styles.statLabel}>Habits</Text>
            <Text style={styles.statValue}>{dbData.habitCompletionRate}%</Text>
            <Text style={styles.statSubText}>completed today</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.statCard} onPress={() => onNavigate('Reflections', { subTab: 'JOURNAL' })}>
            <Text style={styles.statLabel}>Reflection</Text>
            <Text style={[styles.statValue, { color: '#ec4899' }]}>{dbData.journalStreak}d</Text>
            <Text style={styles.statSubText}>journal streak</Text>
          </TouchableOpacity>
        </View>

        {/* Focus Tasks Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Focus Tasks</Text>
            <TouchableOpacity onPress={() => onNavigate('Tasks')}>
              <Text style={styles.manageLink}>Manage</Text>
            </TouchableOpacity>
          </View>

          {todayTasksList.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>All caught up! No tasks left for today.</Text>
            </View>
          ) : (
            todayTasksList.map((task: Task) => (
              <View key={task.id} style={styles.taskItem}>
                <TouchableOpacity style={styles.checkbox} onPress={() => handleToggleTask(task)}>
                  <View style={task.status === 'DONE' ? styles.checkboxChecked : styles.checkboxUnchecked} />
                </TouchableOpacity>
                <View style={styles.taskTextContainer}>
                  <Text style={styles.taskTitle}>{task.title}</Text>
                  {task.description ? <Text style={styles.taskDesc}>{task.description}</Text> : null}
                </View>
              </View>
            ))
          )}
        </View>

        {/* Horizon Targets Section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Horizon Targets</Text>
          
          {/* Add Inline Target Form */}
          <View style={{ gap: 8, marginVertical: 8 }}>
            <TextInput
              style={styles.input}
              placeholder="Add a new target..."
              placeholderTextColor="#94a3b8"
              value={newTargetTitle}
              onChangeText={setNewTargetTitle}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {/* Period Selector Buttons */}
              {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((period) => (
                <TouchableOpacity
                  key={period}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: newTargetPeriod === period ? colors.primary : colors.surfaceBorder,
                    backgroundColor: newTargetPeriod === period ? colors.primaryLight : colors.bg,
                    alignItems: 'center',
                  }}
                  onPress={() => setNewTargetPeriod(period)}
                >
                  <Text style={{ color: newTargetPeriod === period ? colors.primary : colors.textMuted, fontSize: 11, fontWeight: 'bold' }}>
                    {period === 'WEEKLY' ? 'Weekly' : period === 'MONTHLY' ? 'Monthly' : 'Yearly'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Link to Goal Selector */}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: !newTargetGoalId ? colors.primary : colors.surfaceBorder,
                      backgroundColor: !newTargetGoalId ? colors.primaryLight : colors.bg,
                    }}
                    onPress={() => setNewTargetGoalId('')}
                  >
                    <Text style={{ color: !newTargetGoalId ? colors.primary : colors.textMuted, fontSize: 10 }}>No Link</Text>
                  </TouchableOpacity>
                  {goals.map((g: any) => (
                    <TouchableOpacity
                      key={g.id}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: newTargetGoalId === g.id ? colors.primary : colors.surfaceBorder,
                        backgroundColor: newTargetGoalId === g.id ? colors.primaryLight : colors.bg,
                      }}
                      onPress={() => setNewTargetGoalId(g.id)}
                    >
                      <Text style={{ color: newTargetGoalId === g.id ? colors.primary : colors.textMuted, fontSize: 10 }}>{g.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <TouchableOpacity
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 8,
                  backgroundColor: colors.primary,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                onPress={handleAddTarget}
              >
                <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 12 }}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* List Periods & Targets */}
          {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((period) => {
            const periodItems = (horizonGoals || []).filter((g: any) => g.period === period);
            const completedCount = periodItems.filter((g: any) => g.status === 'DONE').length;
            const progressPercent = periodItems.length > 0 ? (completedCount / periodItems.length) * 100 : 0;
            const label = period === 'WEEKLY' ? 'Weekly' : period === 'MONTHLY' ? 'Monthly' : 'Yearly';

            return (
              <View key={period} style={{ marginTop: 12, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>
                    {label} Targets ({completedCount}/{periodItems.length})
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{Math.round(progressPercent)}%</Text>
                </View>
                
                <View style={styles.progressBarContainer}>
                  <View style={[styles.progressBar, { width: `${progressPercent}%`, backgroundColor: period === 'WEEKLY' ? colors.primary : period === 'MONTHLY' ? colors.accent : colors.warning }]} />
                </View>

                {periodItems.map((item: any) => {
                  const linkedGoal = goals.find((g: any) => g.id === item.goalId);
                  return (
                    <View key={item.id} style={[styles.taskItem, { paddingVertical: 8, paddingHorizontal: 10, marginTop: 4, justifyContent: 'space-between' }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <TouchableOpacity
                          style={styles.checkbox}
                          onPress={() => {
                            saveHorizonGoal({
                              ...item,
                              status: item.status === 'DONE' ? 'TODO' : 'DONE',
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                        >
                          <View style={item.status === 'DONE' ? styles.checkboxChecked : styles.checkboxUnchecked} />
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 12.5, textDecorationLine: item.status === 'DONE' ? 'line-through' : 'none' }}>
                            {item.title}
                          </Text>
                          {linkedGoal ? (
                            <Text style={{ color: colors.textMuted, fontSize: 9.5, marginTop: 2 }}>
                              Linked Goal: {linkedGoal.title}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      
                      <TouchableOpacity
                        onPress={() => {
                          sync.deleteEntity('horizonGoals', item.id);
                        }}
                      >
                        <Text style={{ color: colors.danger, fontSize: 12, paddingHorizontal: 6 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>

        {/* Record Win */}
        <View style={styles.winDeadlinesRow}>
          <View style={[styles.sectionCard, { flex: 1 }]}>
            <Text style={styles.sectionTitle}>Record Win</Text>
            <View style={styles.winInputRow}>
              <TextInput
                style={styles.input}
                placeholder="Record a win today..."
                placeholderTextColor="#94a3b8"
                value={quickWin}
                onChangeText={setQuickWin}
              />
              <TouchableOpacity style={styles.saveWinButton} onPress={handleSaveQuickWin}>
                <Text style={styles.saveWinButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
            {quickWinSaved && (
              <Text style={styles.successMessage}>Win saved to journal!</Text>
            )}
          </View>
        </View>

        {/* Upcoming Deadlines */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Upcoming Deadlines</Text>
          {dbData.upcomingDeadlines.length === 0 ? (
            <Text style={styles.emptyText}>No deadlines in the next 7 days.</Text>
          ) : (
            dbData.upcomingDeadlines.map((deadline: any, idx: number) => (
              <View key={idx} style={styles.deadlineItem}>
                <View>
                  <Text style={styles.deadlineTitle}>{deadline.title}</Text>
                  <Text style={styles.deadlineType}>{deadline.type}</Text>
                </View>
                <Text style={styles.deadlineDate}>
                  {new Date(deadline.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Weekly Growth Wrapped Modal */}
      <Modal visible={wrappedVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.wrappedContent}>
            <View style={styles.wrappedHeader}>
              <Text style={styles.wrappedTitle}>Weekly Growth Wrapped</Text>
              <TouchableOpacity onPress={() => setWrappedVisible(false)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {(() => {
              const stats = getWrappedStats();
              return (
                <ScrollView contentContainerStyle={styles.wrappedBody}>
                  <Text style={styles.wrappedRange}>{stats.weekRange}</Text>

                  <View style={styles.wrappedStatsRow}>
                    <View style={styles.wrappedStatBox}>
                      <Text style={styles.wrappedStatNumber}>{stats.completedTasksCount}</Text>
                      <Text style={styles.wrappedStatLabel}>Tasks Done</Text>
                    </View>
                    <View style={styles.wrappedStatBox}>
                      <Text style={styles.wrappedStatNumber}>{stats.habitCompletionRate}%</Text>
                      <Text style={styles.wrappedStatLabel}>Habits Kept</Text>
                    </View>
                  </View>

                  <View style={styles.wrappedSection}>
                    <Text style={styles.wrappedSectionTitle}>Highlight Wins</Text>
                    {stats.wins.map((win: string, i: number) => (
                      <Text key={i} style={styles.wrappedListItem}>• {win}</Text>
                    ))}
                  </View>

                  <View style={styles.wrappedSection}>
                    <Text style={styles.wrappedSectionTitle}>Lessons Learned</Text>
                    {stats.lessons.map((lesson: string, i: number) => (
                      <Text key={i} style={styles.wrappedListItem}>• {lesson}</Text>
                    ))}
                  </View>

                  <View style={styles.wrappedSection}>
                    <Text style={styles.wrappedSectionTitle}>Gratitude</Text>
                    {stats.gratitude.map((grat: string, i: number) => (
                      <Text key={i} style={styles.wrappedListItem}>• {grat}</Text>
                    ))}
                  </View>

                  <TouchableOpacity style={styles.shareBtn} onPress={() => handleShareReport(stats)}>
                    <Text style={styles.shareBtnText}>Share Report</Text>
                  </TouchableOpacity>
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 20,
    paddingTop: 40,
    gap: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: 'System',
  },
  subtext: {
    color: colors.textMuted,
    fontSize: 13,
  },
  syncButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  syncing: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  synced: {
    borderColor: colors.success,
    backgroundColor: colors.success + '15',
  },
  syncError: {
    borderColor: colors.danger,
    backgroundColor: colors.danger + '15',
  },
  syncButtonText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  statValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.text,
  },
  statSubValue: {
    fontSize: 10,
    color: colors.success,
  },
  statSubText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: colors.bg,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: colors.text,
  },
  manageLink: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  emptyContainer: {
    paddingVertical: 15,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 12,
    backgroundColor: colors.bg,
    gap: 12,
  },
  checkbox: {
    padding: 4,
  },
  checkboxUnchecked: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  checkboxChecked: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  taskTextContainer: {
    flex: 1,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  taskDesc: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  winDeadlinesRow: {
    flexDirection: 'row',
  },
  winInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 40,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 13,
  },
  saveWinButton: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 8,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveWinButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  successMessage: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '600',
  },
  deadlineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  deadlineTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  deadlineType: {
    color: colors.textMuted,
    fontSize: 9,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  deadlineDate: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '600',
  },
  wrappedBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 12,
    padding: 12,
    marginTop: -4,
  },
  wrappedBannerText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  wrappedBannerBtn: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  wrappedBannerBtnText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 22, 0.85)',
  },
  wrappedContent: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 20,
    padding: 24,
    overflow: 'hidden',
  },
  wrappedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
    paddingBottom: 16,
    marginBottom: 12,
  },
  wrappedTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  closeBtnText: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: 'bold',
  },
  wrappedBody: {
    gap: 16,
  },
  wrappedRange: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    fontWeight: '600',
  },
  wrappedStatsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  wrappedStatBox: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  wrappedStatNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.accent,
  },
  wrappedStatLabel: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  wrappedSection: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  wrappedSectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.warning,
    textTransform: 'uppercase',
  },
  wrappedListItem: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 16,
  },
  shareBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  shareBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    borderLeftWidth: 6,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  profileCardLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  profileCardBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  profileCardBadgeText: {
    fontSize: 9.5,
    fontWeight: 'bold',
  },
  profileCardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 4,
  },
  profileCardTime: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  profileCardDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.surfaceBorder,
  },
  profileCardNextTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.text,
    marginTop: 4,
  },
  profileCardNextTime: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
});
