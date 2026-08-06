import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Dimensions,
  Platform
} from 'react-native';
import type { Timetable, TimetableActivity, TimetableAssignment } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';
import { getActiveScheduleProfile, getLocalDateStr } from '../utils/calculators';

interface Props {
  sync: any;
  navigation: any;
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

export default function TimetableScreen({ sync, navigation }: Props) {
  const {
    timetables,
    timetableActivities,
    timetableAssignments,
    saveTimetable,
    saveTimetableAssignment,
    deleteEntity,
  } = sync;

  const { colors } = useTheme();

  // Tabs: 'today' (landing screen) | 'collections' (routine templates/creator)
  const [activeTab, setActiveTab] = useState<'today' | 'collections'>('today');
  const [selectedTimetableId, setSelectedTimetableId] = useState<string | null>(null);

  // Form states
  const [assignPreset, setAssignPreset] = useState<'today' | 'tomorrow' | 'week' | 'indefinite' | 'custom'>('indefinite');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [formTitle, setFormTitle] = useState('');
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formColor, setFormColor] = useState('#6366f1');
  const [formReminder, setFormReminder] = useState<number>(0);
  const [formDuration, setFormDuration] = useState('');
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [timePickerTarget, setTimePickerTarget] = useState<'start' | 'end'>('start');
  const [pickerHour, setPickerHour] = useState(9);
  const [pickerMinute, setPickerMinute] = useState(0);
  const [pickerAmPm, setPickerAmPm] = useState<'AM' | 'PM'>('AM');

  const addOneHour = (timeStr: string): string => {
    const [h, m] = timeStr.split(':').map(Number);
    const newH = (h + 1) % 24;
    return `${String(newH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const handleStartTimeChange = (newStartTime: string) => {
    setFormStartTime(newStartTime);
    if (formDuration && !isNaN(Number(formDuration))) {
      const hours = Number(formDuration);
      const [startH, startM] = newStartTime.split(':').map(Number);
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
    const [startH, startM] = formStartTime.split(':').map(Number);
    const totalMinutes = startH * 60 + startM + Math.round(hours * 60);
    const newH = Math.floor(totalMinutes / 60) % 24;
    const newM = Math.floor(totalMinutes % 60);
    setFormEndTime(`${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`);
  };

  const parse24Hour = (timeStr: string) => {
    const [h, m] = (timeStr || '09:00').split(':').map(Number);
    const ampm: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
    let hr = h % 12;
    if (hr === 0) hr = 12;
    return { hour: hr, minute: m, ampm };
  };

  const formatTo24Hour = (hour: number, minute: number, ampm: 'AM' | 'PM') => {
    let hr = hour;
    if (ampm === 'PM' && hr < 12) hr += 12;
    if (ampm === 'AM' && hr === 12) hr = 0;
    return `${String(hr).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  };

  const openTimePicker = (target: 'start' | 'end', currentVal: string) => {
    const { hour, minute, ampm } = parse24Hour(currentVal);
    setPickerHour(hour);
    setPickerMinute(minute);
    setPickerAmPm(ampm);
    setTimePickerTarget(target);
    setTimePickerVisible(true);
  };

  const confirmTimePicker = () => {
    const time24 = formatTo24Hour(pickerHour, pickerMinute, pickerAmPm);
    if (timePickerTarget === 'start') {
      handleStartTimeChange(time24);
    } else {
      setFormEndTime(time24);
    }
    setTimePickerVisible(false);
  };

  const [collectionName, setCollectionName] = useState('');
  const [collectionDesc, setCollectionDesc] = useState('');
  const [collectionColor, setCollectionColor] = useState('#6366f1');

  // Modal displays
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [isAdvancedCollapsed, setIsAdvancedCollapsed] = useState(true);
  const [showCreateCollectionModal, setShowCreateCollectionModal] = useState(false);
  const [selectedEventDetails, setSelectedEventDetails] = useState<any | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  // Live timer state
  const [currentTimeMins, setCurrentTimeMins] = useState(new Date().getHours() * 60 + new Date().getMinutes());

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMins(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Sync selected collection ID
  useEffect(() => {
    if (timetables.length > 0 && !selectedTimetableId) {
      setSelectedTimetableId(timetables[0].id);
    }
  }, [timetables, selectedTimetableId]);

  const activeCollection = useMemo(() => {
    return timetables.find((t: Timetable) => t.id === selectedTimetableId) || null;
  }, [timetables, selectedTimetableId]);

  const todayDateStr = getLocalDateStr();

  // Helper to format Date objects as standard YYYY-MM-DD
  const formatDateStr = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Resolved active profile chronologically
  const resolvedActiveProfile = useMemo(() => {
    return getActiveScheduleProfile(timetableAssignments, timetables, todayDateStr);
  }, [timetableAssignments, timetables, todayDateStr]);

  const timeToMinutes = (tStr: string) => {
    const [h, m] = tStr.split(':').map(Number);
    return h * 60 + m;
  };

  const minutesToTimeStr = (mins: number) => {
    const h = Math.floor(mins / 60).toString().padStart(2, '0');
    const m = (mins % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  const getSuggestions = () => [
    "Review active goals and check milestones",
    "Continue notes drafts or archive finished thoughts",
    "Review task backlogs and schedule priorities",
    "Perform daily reflections or log gratitude notes",
    "Spend 15 mins reviewing learning bookmarks"
  ];

  // Activities under active routine today
  const todayRawList = useMemo(() => {
    if (!resolvedActiveProfile) return [];
    return timetableActivities
      .filter((act: TimetableActivity) => act.timetableId === resolvedActiveProfile.id)
      .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));
  }, [resolvedActiveProfile, timetableActivities]);

  // Today with gaps inserted
  const todayTimelineWithGaps = useMemo(() => {
    const listWithGaps: any[] = [];
    let lastMinutes = timeToMinutes("06:00");

    todayRawList.forEach((act: any) => {
      const actStart = timeToMinutes(act.startTime);
      const actEnd = timeToMinutes(act.endTime);

      if (actStart > lastMinutes) {
        const gapDuration = actStart - lastMinutes;
        if (gapDuration >= 30) {
          const hours = Math.floor(gapDuration / 60);
          const mins = gapDuration % 60;
          const durationStr = hours > 0 
            ? `${hours} hr${hours > 1 ? 's' : ''}${mins > 0 ? ` ${mins} m` : ''}`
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
            color: "rgba(100, 116, 139, 0.05)"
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
          ? `${hours} hr${hours > 1 ? 's' : ''}${mins > 0 ? ` ${mins} m` : ''}`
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
          color: "rgba(100, 116, 139, 0.05)"
        });
      }
    }

    return listWithGaps;
  }, [todayRawList]);

  // Current Happening Now & Next Up Event
  const { currentEvent, nextEvent, minutesRemaining } = useMemo(() => {
    let current: any = null;
    let next: any = null;
    let remaining = 0;

    todayRawList.forEach((act: any) => {
      const startMin = timeToMinutes(act.startTime);
      const endMin = timeToMinutes(act.endTime);

      if (currentTimeMins >= startMin && currentTimeMins < endMin) {
        current = act;
        remaining = endMin - currentTimeMins;
      } else if (startMin >= currentTimeMins && (!next || startMin < timeToMinutes(next.startTime))) {
        next = act;
      }
    });

    return { currentEvent: current, nextEvent: next, minutesRemaining: remaining };
  }, [todayRawList, currentTimeMins]);

  // Routine designer activities (ignores dayOfWeek selector, single pattern)
  const routineDesignerActivities = useMemo(() => {
    if (!selectedTimetableId) return [];
    return timetableActivities
      .filter((act: TimetableActivity) => act.timetableId === selectedTimetableId)
      .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));
  }, [timetableActivities, selectedTimetableId]);

  const { totalPlannedMins, remainingFreeMins } = useMemo(() => {
    let total = 0;
    routineDesignerActivities.forEach((act: any) => {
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

  const activeAssignmentsList = useMemo(() => {
    if (!selectedTimetableId) return [];
    return timetableAssignments.filter((a: TimetableAssignment) => a.timetableId === selectedTimetableId);
  }, [timetableAssignments, selectedTimetableId]);

  const handleSaveEvent = () => {
    if (!selectedTimetableId || !formTitle.trim() || !formStartTime || !formEndTime) {
      Alert.alert('Error', 'Please fill in Title, Start Time, and End Time.');
      return;
    }

    const startVal = timeToMinutes(formStartTime);
    const endVal = timeToMinutes(formEndTime);
    if (endVal <= startVal) {
      Alert.alert('Error', 'End Time must be strictly after Start Time.');
      return;
    }

    const activityId = 'act_' + Math.random().toString(36).substring(2, 9);
    const newAct: TimetableActivity = {
      id: activityId,
      timetableId: selectedTimetableId,
      dayOfWeek: 1, // default daily routine
      title: formTitle.trim(),
      startTime: formStartTime,
      endTime: formEndTime,
      location: formLocation.trim() || undefined,
      notes: formNotes.trim() || undefined,
      color: formColor,
      reminderOffset: formReminder || undefined,
    };

    const routineActs = timetableActivities.filter((act: TimetableActivity) => act.timetableId === selectedTimetableId);
    const updated = [...routineActs, newAct].sort((a, b) => a.startTime.localeCompare(b.startTime));

    if (activeCollection) {
      saveTimetable(activeCollection, updated);
      Alert.alert('Success', 'Time slot added to routine!');
    }

    setShowAddEventModal(false);
    setFormTitle('');
    setFormLocation('');
    setFormNotes('');
    setIsAdvancedCollapsed(true);
  };

  const handleDeleteEvent = (eventId: string) => {
    if (!activeCollection) return;
    Alert.alert('Delete Event', 'Are you sure you want to remove this event slot?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const remaining = timetableActivities.filter((act: TimetableActivity) => act.timetableId === selectedTimetableId && act.id !== eventId);
          saveTimetable(activeCollection, remaining);
          setSelectedEventDetails(null);
        }
      }
    ]);
  };

  const handleSaveCollection = () => {
    if (!collectionName.trim()) return;
    const targetId = 'timetable_' + Math.random().toString(36).substring(2, 9);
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
    setCollectionName('');
    setCollectionDesc('');
    Alert.alert('Success', 'Routine created successfully!');
  };

  const handleImportTemplate = (tpl: typeof TIMETABLE_TEMPLATES[0]) => {
    const newId = 'timetable_' + Math.random().toString(36).substring(2, 9);
    const newCollection: Timetable = {
      id: newId,
      name: tpl.name,
      description: tpl.description,
      color: tpl.color,
      isArchived: false,
    };

    const newActivities: TimetableActivity[] = tpl.activities.map((act) => ({
      ...act,
      id: 'act_' + Math.random().toString(36).substring(2, 9),
      timetableId: newId,
    }));

    saveTimetable(newCollection, newActivities);
    setSelectedTimetableId(newId);
    setActiveTab('today');
    Alert.alert('Success', `Template "${tpl.name}" imported.`);
  };

  const handleCreateAssignment = () => {
    if (!selectedTimetableId) return;

    let startDate = todayDateStr;
    let endDate: string | undefined = undefined;
    const today = new Date();

    if (assignPreset === 'today') {
      startDate = todayDateStr;
      endDate = todayDateStr;
    } else if (assignPreset === 'tomorrow') {
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      startDate = formatDateStr(tomorrow);
      endDate = formatDateStr(tomorrow);
    } else if (assignPreset === 'week') {
      startDate = todayDateStr;
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 6);
      endDate = formatDateStr(nextWeek);
    } else if (assignPreset === 'indefinite') {
      startDate = todayDateStr;
      endDate = undefined;
    } else if (assignPreset === 'custom') {
      if (!customStart.trim()) {
        Alert.alert('Error', 'Start date is required.');
        return;
      }
      startDate = customStart.trim();
      endDate = customEnd.trim() || undefined;
    }

    const newAssignment: TimetableAssignment = {
      id: 'ass_' + Math.random().toString(36).substring(2, 9),
      timetableId: selectedTimetableId,
      startDate,
      endDate,
    };

    saveTimetableAssignment(newAssignment);
    setShowAssignModal(false);
    Alert.alert('Success', 'Routine assigned successfully!');
  };

  const handleRemoveAssignment = (id: string) => {
    Alert.alert('Delete Assignment', 'Are you sure you want to remove this assignment?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteEntity('timetableAssignments', id) }
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Visual Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brandTitle, { color: colors.text }]}>Routines</Text>
          <Text style={[styles.brandSubtitle, { color: colors.textMuted }]}>Chaos to clarity</Text>
        </View>

        {/* Small toggle tab headers */}
        <View style={styles.tabToggleRow}>
          {(['today', 'collections'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tabToggleBtn, activeTab === tab && { borderBottomColor: colors.primary }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabToggleText, { color: activeTab === tab ? colors.primary : colors.textMuted }]}>
                {tab === 'today' ? 'Today' : 'Manage'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        {/* 1. Today overview tab panel */}
        {activeTab === 'today' && (
          <View style={styles.tabPanel}>
            {/* Active profile badge */}
            <View style={[styles.activeRoutineBanner, { backgroundColor: colors.surface, borderLeftColor: resolvedActiveProfile?.color || colors.surfaceBorder }]}>
              <Text style={[styles.smallLabel, { color: colors.textMuted }]}>ACTIVE ROUTINE</Text>
              <Text style={[styles.bannerTitle, { color: colors.text }]}>
                {resolvedActiveProfile ? resolvedActiveProfile.name : 'No Active Routine'}
              </Text>
            </View>

            {/* Happening Now & Next Up Cards */}
            <View style={styles.statusCardsRow}>
              {/* Happening Now card */}
              <View style={[styles.nowCard, { backgroundColor: colors.surface, borderLeftColor: currentEvent ? currentEvent.color : colors.surfaceBorder }]}>
                <Text style={[styles.cardMetaLabel, { color: colors.textMuted }]}>HAPPENING NOW</Text>
                {currentEvent ? (
                  <View style={{ width: '100%' }}>
                    <Text style={[styles.cardEventTitle, { color: colors.text }]} numberOfLines={1}>{currentEvent.title}</Text>
                    <Text style={[styles.cardEventTime, { color: colors.textMuted }]}>{currentEvent.startTime} - {currentEvent.endTime}</Text>
                    {minutesRemaining > 0 && (
                      <View style={styles.cardEventProgressWrapper}>
                        <View style={[styles.cardProgressBg, { backgroundColor: colors.bg }]}>
                          <View style={[styles.cardProgressFill, { width: `${Math.min(100, (minutesRemaining / (timeToMinutes(currentEvent.endTime) - timeToMinutes(currentEvent.startTime))) * 100)}%`, backgroundColor: currentEvent.color || colors.primary }]} />
                        </View>
                        <Text style={[styles.cardProgressText, { color: colors.textMuted }]}>{minutesRemaining}m left</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View>
                    <Text style={[styles.cardEventTitle, { color: colors.textMuted }]}>Free Time</Text>
                    <Text style={[styles.cardEventTime, { color: colors.textMuted }]}>Clear schedule slot</Text>
                  </View>
                )}
              </View>

              {/* Next Up card */}
              <View style={[styles.nextCard, { backgroundColor: colors.surface, borderLeftColor: nextEvent ? nextEvent.color : colors.surfaceBorder }]}>
                <Text style={[styles.cardMetaLabel, { color: colors.textMuted }]}>UP NEXT</Text>
                {nextEvent ? (
                  <View>
                    <Text style={[styles.cardEventTitle, { color: colors.text }]} numberOfLines={1}>{nextEvent.title}</Text>
                    <Text style={[styles.cardEventTime, { color: colors.textMuted }]}>Starts at {nextEvent.startTime}</Text>
                  </View>
                ) : (
                  <View>
                    <Text style={[styles.cardEventTitle, { color: colors.textMuted }]}>End of day</Text>
                    <Text style={[styles.cardEventTime, { color: colors.textMuted }]}>No events remaining</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Quick switcher buttons list */}
            <View style={[styles.quickSwitchWrapper, { backgroundColor: colors.surface }]}>
              <Text style={[styles.quickSwitchHeader, { color: colors.text }]}>Quick Switch Routine</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickSwitchScroll}>
                {timetables.map((t: any) => {
                  const isActive = resolvedActiveProfile?.id === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.quickSwitchBadge, { backgroundColor: isActive ? colors.primary : colors.bg, borderColor: t.color }]}
                      onPress={() => {
                        const newAssignment: TimetableAssignment = {
                          id: 'ass_' + Math.random().toString(36).substring(2, 9),
                          timetableId: t.id,
                          startDate: todayDateStr,
                          endDate: undefined
                        };
                        saveTimetableAssignment(newAssignment);
                        Alert.alert('Activated', `Activated routine "${t.name}" indefinitely.`);
                      }}
                    >
                      <Text style={[styles.quickSwitchText, { color: isActive ? '#fff' : colors.text }]}>
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Today timeline */}
            <View style={[styles.timelineMainContainer, { backgroundColor: colors.surface }]}>
              <Text style={[styles.timelineHeader, { color: colors.text }]}>Today's Execution Timeline</Text>
              
              {todayTimelineWithGaps.length === 0 ? (
                <View style={styles.emptyTimeline}>
                  <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>No routine timeline configured for today.</Text>
                </View>
              ) : (
                <View style={styles.timelineList}>
                  {todayTimelineWithGaps.map((item, index) => {
                    const isNow = currentEvent && currentEvent.id === item.id;
                    return (
                      <View key={item.id} style={styles.timelineRow}>
                        {/* Dot indicator and timeline line connector */}
                        <View style={styles.timelineLeftLineCol}>
                          <View style={[styles.timelineDot, { backgroundColor: isNow ? colors.primary : item.isFreeTime ? colors.textMuted : colors.surfaceBorder }]} />
                          {index < todayTimelineWithGaps.length - 1 && (
                            <View style={[styles.timelineVerticalLine, { backgroundColor: colors.surfaceBorder }]} />
                          )}
                        </View>

                        {/* Card contents */}
                        <TouchableOpacity
                          activeOpacity={item.isFreeTime ? 1 : 0.7}
                          style={[styles.timelineCard, {
                            backgroundColor: item.isFreeTime ? colors.bg : colors.surface,
                            borderLeftColor: item.color || colors.primary,
                            borderColor: isNow ? colors.primary : colors.surfaceBorder,
                            borderWidth: isNow ? 2 : 1
                          }]}
                          onPress={() => {
                            if (!item.isFreeTime) {
                              setSelectedEventDetails(item);
                            }
                          }}
                        >
                          <View style={styles.cardHeaderRow}>
                            <Text style={[styles.cardTimeText, { color: colors.textMuted }]}>{item.startTime} - {item.endTime}</Text>
                            {item.isFreeTime && (
                              <Text style={[styles.freeBadge, { color: colors.textMuted }]}>{item.duration} free</Text>
                            )}
                          </View>
                          <Text style={[styles.cardTitleText, { color: item.isFreeTime ? colors.textMuted : colors.text }]}>{item.title}</Text>
                          {item.location && !item.isFreeTime && (
                            <Text style={[styles.cardLocationText, { color: colors.textMuted }]}>{item.location}</Text>
                          )}
                          {item.isFreeTime && (
                            <View style={styles.suggestionBox}>
                              <Text style={[styles.suggestionHeading, { color: colors.primary }]}>SUGGESTION:</Text>
                              <Text style={[styles.suggestionText, { color: colors.textMuted }]}>{item.suggestion}</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        )}

        {/* 2. Collections tab panel */}
        {activeTab === 'collections' && (
          <View style={styles.tabPanel}>
            {/* Workspaces header */}
            <View style={styles.collectionsSectionHeader}>
              <Text style={[styles.sectionTitleText, { color: colors.text }]}>Routine Workspaces</Text>
              <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primary }]} onPress={() => setShowCreateCollectionModal(true)}>
                <Text style={styles.addButtonText}>+ Create</Text>
              </TouchableOpacity>
            </View>

            {/* Horizontal routine selector badges */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalSelectorScroll}>
              {timetables.map((t: any) => {
                const isSelected = selectedTimetableId === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.routineChip, { backgroundColor: isSelected ? colors.primary : colors.surface, borderColor: t.color }]}
                    onPress={() => setSelectedTimetableId(t.id)}
                  >
                    <View style={[styles.chipDot, { backgroundColor: t.color || colors.primary }]} />
                    <Text style={[styles.routineChipText, { color: isSelected ? '#fff' : colors.text }]}>{t.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Design workspace container */}
            {activeCollection ? (
              <View style={[styles.designerPanel, { backgroundColor: colors.surface }]}>
                {/* Active selection controls */}
                <View style={styles.designerHeadControls}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.designerCollectionTitle, { color: colors.text }]}>{activeCollection.name}</Text>
                    <Text style={[styles.designerCollectionDesc, { color: colors.textMuted }]}>{activeCollection.description || "No description set"}</Text>
                  </View>
                  <View style={styles.designerActionRow}>
                    <TouchableOpacity style={[styles.designerSubBtn, { backgroundColor: colors.bg }]} onPress={() => setShowAssignModal(true)}>
                      <Text style={[styles.designerSubBtnText, { color: colors.primary }]}>Assign</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.designerSubBtn, { backgroundColor: colors.bg }]} onPress={() => {
                      // Duplicate
                      const newId = 'timetable_' + Math.random().toString(36).substring(2, 9);
                      const copy = { id: newId, name: `${activeCollection.name} (Copy)`, description: activeCollection.description, color: activeCollection.color, isArchived: false };
                      const acts = timetableActivities.filter((a: any) => a.timetableId === activeCollection.id).map((a: any) => ({ ...a, id: 'act_' + Math.random().toString(36).substring(2, 9), timetableId: newId }));
                      saveTimetable(copy, acts);
                      setSelectedTimetableId(newId);
                      Alert.alert('Duplicated', `Duplicated "${activeCollection.name}"`);
                    }}>
                      <Text style={[styles.designerSubBtnText, { color: colors.text }]}>Copy</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.designerSubBtn, { backgroundColor: colors.bg }]} onPress={() => {
                      Alert.alert('Delete Routine', `Are you sure you want to remove "${activeCollection.name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => {
                            deleteEntity("timetables", activeCollection.id);
                            setSelectedTimetableId(null);
                          }
                        }
                      ]);
                    }}>
                      <Text style={[styles.designerSubBtnText, { color: colors.danger }]}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Designer Slots list */}
                <View style={styles.designerTimelineWrapper}>
                  <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <Text style={[styles.designerTimelineTitle, { color: colors.text }]}>Routine Designer</Text>
                    <TouchableOpacity 
                      style={[styles.designerSlotAddBtn, { backgroundColor: colors.primary }]} 
                      onPress={() => {
                        const lastAct = routineDesignerActivities[routineDesignerActivities.length - 1];
                        const defaultStart = lastAct ? lastAct.endTime : '09:00';
                        const defaultEnd = lastAct ? addOneHour(lastAct.endTime) : '10:00';
                        setFormStartTime(defaultStart);
                        setFormEndTime(defaultEnd);
                        setFormTitle('');
                        setFormLocation('');
                        setFormNotes('');
                        setFormColor('#6366f1');
                        setFormReminder(0);
                        setShowAddEventModal(true);
                      }}
                    >
                      <Text style={styles.designerSlotAddBtnText}>+ Slot</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Planned Stats Row */}
                  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                    <View style={{ flex: 1, padding: 10, backgroundColor: colors.bg, borderRadius: 8, borderWidth: 1, borderColor: colors.surfaceBorder }}>
                      <Text style={{ fontSize: 9, color: colors.textMuted, fontWeight: 'bold', textTransform: 'uppercase' }}>Planned</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary, marginTop: 2 }}>{plannedHoursStr} hrs</Text>
                    </View>
                    <View style={{ flex: 1, padding: 10, backgroundColor: colors.bg, borderRadius: 8, borderWidth: 1, borderColor: colors.surfaceBorder }}>
                      <Text style={{ fontSize: 9, color: colors.textMuted, fontWeight: 'bold', textTransform: 'uppercase' }}>Free</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success, marginTop: 2 }}>{freeHoursStr} hrs</Text>
                    </View>
                    <View style={{ flex: 1, padding: 10, backgroundColor: colors.bg, borderRadius: 8, borderWidth: 1, borderColor: colors.surfaceBorder }}>
                      <Text style={{ fontSize: 9, color: colors.textMuted, fontWeight: 'bold', textTransform: 'uppercase' }}>Ratio</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 2 }}>
                        {Math.round((totalPlannedMins / 1440) * 100)}%
                      </Text>
                    </View>
                  </View>

                  {routineDesignerActivities.length === 0 ? (
                    <View style={styles.emptyDesignerBox}>
                      <Text style={[styles.emptyDesignerText, { color: colors.textMuted }]}>
                        No activity slots configured for this routine. Click "+ Slot" to design its daily sequence.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.designerList}>
                      {routineDesignerActivities.map((act: any) => (
                        <TouchableOpacity
                          key={act.id}
                          style={[styles.designerSlotCard, { backgroundColor: colors.bg, borderLeftColor: act.color || activeCollection.color }]}
                          onPress={() => setSelectedEventDetails(act)}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.designerSlotTime, { color: colors.primary }]}>{act.startTime} - {act.endTime}</Text>
                            <Text style={[styles.designerSlotTitle, { color: colors.text }]}>{act.title}</Text>
                            {act.location && <Text style={[styles.designerSlotLocation, { color: colors.textMuted }]}>{act.location}</Text>}
                          </View>
                          <TouchableOpacity style={styles.designerSlotDeleteBtn} onPress={() => handleDeleteEvent(act.id)}>
                            <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>Delete</Text>
                          </TouchableOpacity>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.emptyWorkspaceContainer}>
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>Create or select a routine from the list above.</Text>
              </View>
            )}

            {/* Template Libraries */}
            <View style={[styles.templatesContainer, { backgroundColor: colors.surface }]}>
              <Text style={[styles.templatesHeader, { color: colors.text }]}>Routine Templates</Text>
              {TIMETABLE_TEMPLATES.map((tpl) => (
                <View key={tpl.name} style={[styles.templateCard, { borderBottomColor: colors.surfaceBorder }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.templateTitle, { color: colors.text }]}>{tpl.name}</Text>
                    <Text style={[styles.templateDesc, { color: colors.textMuted }]}>{tpl.description}</Text>
                  </View>
                  <TouchableOpacity style={[styles.templateImportBtn, { backgroundColor: colors.primary }]} onPress={() => handleImportTemplate(tpl)}>
                    <Text style={styles.templateImportBtnText}>Import</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* MODAL 1: SLOT DETAIL OVERVIEW */}
      <Modal animationType="slide" transparent={true} visible={selectedEventDetails !== null} onRequestClose={() => setSelectedEventDetails(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            {selectedEventDetails && (
              <View style={styles.sheetBody}>
                <View style={styles.sheetHeader}>
                  <Text style={[styles.sheetMetaText, { color: colors.primary }]}>Routine slot details</Text>
                  <TouchableOpacity onPress={() => setSelectedEventDetails(null)}>
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>Close</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ marginVertical: 20 }}>
                  <Text style={[styles.sheetTitle, { color: colors.text }]}>{selectedEventDetails.title}</Text>
                  <Text style={[styles.sheetTimeStr, { color: colors.textMuted }]}>
                    Daily Time: {selectedEventDetails.startTime} - {selectedEventDetails.endTime}
                  </Text>

                  {selectedEventDetails.location && (
                    <View style={styles.sheetDetailSection}>
                      <Text style={[styles.sheetSectionHeading, { color: colors.textMuted }]}>LOCATION</Text>
                      <Text style={[styles.sheetSectionVal, { color: colors.text }]}>{selectedEventDetails.location}</Text>
                    </View>
                  )}

                  {selectedEventDetails.notes && (
                    <View style={styles.sheetDetailSection}>
                      <Text style={[styles.sheetSectionHeading, { color: colors.textMuted }]}>NOTES</Text>
                      <Text style={[styles.sheetSectionVal, { color: colors.textMuted }]}>{selectedEventDetails.notes}</Text>
                    </View>
                  )}
                </ScrollView>

                <TouchableOpacity style={[styles.deleteButton, { backgroundColor: colors.bg }]} onPress={() => handleDeleteEvent(selectedEventDetails.id)}>
                  <Text style={[styles.deleteButtonText, { color: colors.danger }]}>Remove Slot</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* MODAL 2: ADD TIME SLOT WITH PROGRESSIVE DISCLOSURE */}
      <Modal animationType="slide" transparent={true} visible={showAddEventModal} onRequestClose={() => setShowAddEventModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetBody}>
              <Text style={[styles.sheetTitle, { color: colors.text, fontSize: 18, marginBottom: 12 }]}>Add Event Slot</Text>
              
              <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.text }]}>Title *</Text>
                  <TextInput
                    style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                    placeholder="e.g. Focus work, Study block"
                    placeholderTextColor={colors.textMuted}
                    value={formTitle}
                    onChangeText={setFormTitle}
                  />
                </View>

                <View style={styles.inputGroupRow}>
                  <TouchableOpacity 
                    style={{ flex: 1, marginRight: 8 }}
                    onPress={() => openTimePicker('start', formStartTime)}
                  >
                    <Text style={[styles.inputLabel, { color: colors.text }]}>Start Time *</Text>
                    <View style={[styles.modalInput, { borderColor: colors.surfaceBorder, justifyContent: 'center' }]}>
                      <Text style={{ color: colors.text, fontWeight: '600' }}>
                        {(() => {
                          const { hour, minute, ampm } = parse24Hour(formStartTime);
                          return `${hour}:${String(minute).padStart(2, '0')} ${ampm}`;
                        })()}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>Duration (hours)</Text>
                    <TextInput
                      style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                      placeholder="e.g. 1.5"
                      keyboardType="numeric"
                      placeholderTextColor={colors.textMuted}
                      value={formDuration}
                      onChangeText={handleDurationChange}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <TouchableOpacity 
                    onPress={() => openTimePicker('end', formEndTime)}
                    style={{ width: '100%' }}
                  >
                    <Text style={[styles.inputLabel, { color: colors.text }]}>End Time *</Text>
                    <View style={[styles.modalInput, { borderColor: colors.surfaceBorder, justifyContent: 'center' }]}>
                      <Text style={{ color: colors.text, fontWeight: '600' }}>
                        {(() => {
                          const { hour, minute, ampm } = parse24Hour(formEndTime);
                          return `${hour}:${String(minute).padStart(2, '0')} ${ampm}`;
                        })()}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Progressive Disclosure Section */}
                <TouchableOpacity style={styles.advancedToggleRow} onPress={() => setIsAdvancedCollapsed(!isAdvancedCollapsed)}>
                  <Text style={[styles.advancedToggleText, { color: colors.primary }]}>
                    {isAdvancedCollapsed ? 'Show Advanced' : 'Hide Advanced'}
                  </Text>
                </TouchableOpacity>

                {!isAdvancedCollapsed && (
                  <View style={styles.advancedFields}>
                    <View style={styles.inputGroup}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>Location</Text>
                      <TextInput
                        style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                        placeholder="Library, Focus Desk"
                        placeholderTextColor={colors.textMuted}
                        value={formLocation}
                        onChangeText={setFormLocation}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>Notes / Goals</Text>
                      <TextInput
                        style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                        placeholder="Study chapters, PR reviews"
                        placeholderTextColor={colors.textMuted}
                        value={formNotes}
                        onChangeText={setFormNotes}
                      />
                    </View>

                    <View style={styles.inputGroupRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={[styles.inputLabel, { color: colors.text }]}>Color</Text>
                        <TextInput
                          style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                          placeholder="#6366f1"
                          placeholderTextColor={colors.textMuted}
                          value={formColor}
                          onChangeText={setFormColor}
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={[styles.inputLabel, { color: colors.text }]}>Reminder Offset (mins)</Text>
                        <TextInput
                          style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                          placeholder="0"
                          keyboardType="numeric"
                          placeholderTextColor={colors.textMuted}
                          value={String(formReminder)}
                          onChangeText={(v) => setFormReminder(Number(v) || 0)}
                        />
                      </View>
                    </View>
                  </View>
                )}
              </ScrollView>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity style={[styles.modalBtnSec, { borderColor: colors.surfaceBorder }]} onPress={() => { setShowAddEventModal(false); setIsAdvancedCollapsed(true); }}>
                  <Text style={{ color: colors.text }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtnPrim, { backgroundColor: colors.primary }]} onPress={handleSaveEvent}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Visual Touch-friendly Time Picker Modal */}
      <Modal visible={timePickerVisible} transparent animationType="fade" onRequestClose={() => setTimePickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface, width: '90%', alignSelf: 'center', padding: 20, borderRadius: 12 }]}>
            <Text style={[styles.sheetTitle, { color: colors.text, fontSize: 16, fontWeight: 'bold', marginBottom: 16, textAlign: 'center' }]}>
              Select {timePickerTarget === 'start' ? 'Start Time' : 'End Time'}
            </Text>

            {/* Segmented AM/PM selector */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 16, gap: 12 }}>
              {['AM', 'PM'].map((ampm) => (
                <TouchableOpacity
                  key={ampm}
                  style={{
                    paddingVertical: 8,
                    paddingHorizontal: 20,
                    borderRadius: 8,
                    backgroundColor: pickerAmPm === ampm ? colors.primary : colors.bg,
                    borderWidth: 1,
                    borderColor: pickerAmPm === ampm ? colors.primary : colors.surfaceBorder,
                  }}
                  onPress={() => setPickerAmPm(ampm as 'AM' | 'PM')}
                >
                  <Text style={{ color: pickerAmPm === ampm ? '#ffffff' : colors.text, fontWeight: 'bold' }}>{ampm}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Hour Grid (4 columns) */}
            <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8, fontWeight: '600' }}>Hour</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                <TouchableOpacity
                  key={h}
                  style={{
                    width: 50,
                    height: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 8,
                    backgroundColor: pickerHour === h ? colors.primary : colors.bg,
                    borderWidth: 1,
                    borderColor: pickerHour === h ? colors.primary : colors.surfaceBorder,
                  }}
                  onPress={() => setPickerHour(h)}
                >
                  <Text style={{ color: pickerHour === h ? '#ffffff' : colors.text, fontWeight: 'bold', fontSize: 14 }}>{h}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Minute Grid */}
            <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8, fontWeight: '600' }}>Minute</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 20 }}>
              {[0, 15, 30, 45].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={{
                    flex: 1,
                    height: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 8,
                    backgroundColor: pickerMinute === m ? colors.primary : colors.bg,
                    borderWidth: 1,
                    borderColor: pickerMinute === m ? colors.primary : colors.surfaceBorder,
                  }}
                  onPress={() => setPickerMinute(m)}
                >
                  <Text style={{ color: pickerMinute === m ? '#ffffff' : colors.text, fontWeight: 'bold', fontSize: 14 }}>
                    {String(m).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Action Row */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.surfaceBorder }}
                onPress={() => setTimePickerVisible(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.primary }}
                onPress={confirmTimePicker}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 3: ASSIGN ROUTINE PRESETS */}
      <Modal animationType="slide" transparent={true} visible={showAssignModal} onRequestClose={() => setShowAssignModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetBody}>
              <Text style={[styles.sheetTitle, { color: colors.text, fontSize: 18, marginBottom: 12 }]}>Assign Routine</Text>
              
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Select Date Preset</Text>
                <View style={styles.presetButtonsGrid}>
                  {([
                    { label: 'Use Today', value: 'today' },
                    { label: 'Use Tomorrow', value: 'tomorrow' },
                    { label: 'Use Next 7 Days', value: 'week' },
                    { label: 'Use Indefinitely', value: 'indefinite' },
                    { label: 'Custom Range', value: 'custom' },
                  ] as const).map((item) => (
                    <TouchableOpacity
                      key={item.value}
                      style={[styles.presetSelectBtn, { backgroundColor: assignPreset === item.value ? colors.primary : colors.bg }]}
                      onPress={() => setAssignPreset(item.value)}
                    >
                      <Text style={[styles.presetSelectText, { color: assignPreset === item.value ? '#fff' : colors.text }]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {assignPreset === 'custom' && (
                <View style={styles.inputGroupRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>Start (YYYY-MM-DD)</Text>
                    <TextInput
                      style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                      placeholder="e.g. 2026-07-15"
                      placeholderTextColor={colors.textMuted}
                      value={customStart}
                      onChangeText={setCustomStart}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>End (YYYY-MM-DD)</Text>
                    <TextInput
                      style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                      placeholder="e.g. 2026-07-22"
                      placeholderTextColor={colors.textMuted}
                      value={customEnd}
                      onChangeText={setCustomEnd}
                    />
                  </View>
                </View>
              )}

              <View style={[styles.assignmentsListWrapper, { borderTopColor: colors.surfaceBorder }]}>
                <Text style={[styles.assignmentsHeader, { color: colors.textMuted }]}>EXISTING TIMELINE ASSIGNMENTS</Text>
                {activeAssignmentsList.length === 0 ? (
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>No assignments for this routine.</Text>
                ) : (
                  <ScrollView style={{ maxHeight: 120 }}>
                    {activeAssignmentsList.map((a: any) => (
                      <View key={a.id} style={[styles.assignmentBadge, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                        <View>
                          <Text style={[styles.assignmentBadgeText, { color: colors.text }]}>{a.startDate}</Text>
                          <Text style={{ fontSize: 9, color: colors.textMuted }}>to {a.endDate || 'Indefinite'}</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleRemoveAssignment(a.id)}>
                          <Text style={{ color: colors.danger, fontSize: 10, fontWeight: '700' }}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity style={[styles.modalBtnSec, { borderColor: colors.surfaceBorder }]} onPress={() => setShowAssignModal(false)}>
                  <Text style={{ color: colors.text }}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtnPrim, { backgroundColor: colors.primary }]} onPress={handleCreateAssignment}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 4: CREATE ROUTINE WORKSPACE */}
      <Modal animationType="slide" transparent={true} visible={showCreateCollectionModal} onRequestClose={() => setShowCreateCollectionModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetBody}>
              <Text style={[styles.sheetTitle, { color: colors.text, fontSize: 18, marginBottom: 12 }]}>Create Routine</Text>
              
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Routine Name *</Text>
                <TextInput
                  style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                  placeholder="e.g. Startup Sprint, Weekend"
                  placeholderTextColor={colors.textMuted}
                  value={collectionName}
                  onChangeText={setCollectionName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Description</Text>
                <TextInput
                  style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                  placeholder="e.g. Isolation, heavy implement cycles"
                  placeholderTextColor={colors.textMuted}
                  value={collectionDesc}
                  onChangeText={setCollectionDesc}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Brand Color Hex</Text>
                <TextInput
                  style={[styles.modalInput, { borderColor: colors.surfaceBorder, color: colors.text }]}
                  placeholder="#6366f1"
                  placeholderTextColor={colors.textMuted}
                  value={collectionColor}
                  onChangeText={setCollectionColor}
                />
              </View>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity style={[styles.modalBtnSec, { borderColor: colors.surfaceBorder }]} onPress={() => setShowCreateCollectionModal(false)}>
                  <Text style={{ color: colors.text }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtnPrim, { backgroundColor: colors.primary }]} onPress={handleSaveCollection}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Create</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  tabToggleRow: {
    flexDirection: 'row',
    gap: 16,
  },
  tabToggleBtn: {
    paddingVertical: 4,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  tabPanel: {
    flexDirection: 'column',
    gap: 16,
  },
  activeRoutineBanner: {
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 5,
    alignItems: 'flex-start',
  },
  smallLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  statusCardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  nowCard: {
    flex: 1.2,
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    alignItems: 'flex-start',
  },
  nextCard: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    alignItems: 'flex-start',
  },
  cardMetaLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  cardEventTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardEventTime: {
    fontSize: 11,
    marginTop: 2,
  },
  cardEventProgressWrapper: {
    marginTop: 8,
    width: '100%',
  },
  cardProgressBg: {
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  cardProgressFill: {
    height: '100%',
    borderRadius: 1.5,
  },
  cardProgressText: {
    fontSize: 9,
    marginTop: 4,
    fontWeight: '600',
  },
  quickSwitchWrapper: {
    padding: 14,
    borderRadius: 12,
    alignItems: 'flex-start',
  },
  quickSwitchHeader: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 10,
  },
  quickSwitchScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  quickSwitchBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 6,
  },
  quickSwitchText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  timelineMainContainer: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'flex-start',
  },
  timelineHeader: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 16,
  },
  emptyTimeline: {
    paddingVertical: 30,
    width: '100%',
    alignItems: 'center',
  },
  timelineList: {
    flexDirection: 'column',
    width: '100%',
  },
  timelineRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 12,
  },
  timelineLeftLineCol: {
    width: 20,
    alignItems: 'center',
    position: 'relative',
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    zIndex: 2,
    marginTop: 18,
  },
  timelineVerticalLine: {
    position: 'absolute',
    top: 26,
    bottom: -20,
    width: 1.5,
  },
  timelineCard: {
    flex: 1,
    marginLeft: 8,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  cardTimeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  freeBadge: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  cardTitleText: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  cardLocationText: {
    fontSize: 10.5,
    marginTop: 2,
  },
  suggestionBox: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
    alignItems: 'flex-start',
    width: '100%',
  },
  suggestionHeading: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  suggestionText: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  collectionsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitleText: {
    fontSize: 16,
    fontWeight: '900',
  },
  addButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  horizontalSelectorScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  routineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 6,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  routineChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  designerPanel: {
    padding: 16,
    borderRadius: 12,
  },
  designerHeadControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
    paddingBottom: 12,
    marginBottom: 16,
  },
  designerCollectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  designerCollectionDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  designerActionRow: {
    flexDirection: 'row',
    gap: 6,
  },
  designerSubBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  designerSubBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  designerTimelineWrapper: {
    flexDirection: 'column',
  },
  designerTimelineTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  designerSlotAddBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  designerSlotAddBtnText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  emptyDesignerBox: {
    paddingVertical: 30,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    borderColor: 'rgba(0,0,0,0.1)',
    width: '100%',
  },
  emptyDesignerText: {
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 15,
    paddingHorizontal: 20,
  },
  designerList: {
    flexDirection: 'column',
    gap: 8,
  },
  designerSlotCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
  },
  designerSlotTime: {
    fontSize: 11,
    fontWeight: '800',
  },
  designerSlotTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  designerSlotLocation: {
    fontSize: 10.5,
    marginTop: 1,
  },
  designerSlotDeleteBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  emptyWorkspaceContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    width: '100%',
  },
  templatesContainer: {
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
    alignItems: 'flex-start',
  },
  templatesHeader: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 12,
  },
  templateCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  templateTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  templateDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  templateImportBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  templateImportBtnText: {
    color: '#fff',
    fontSize: 10.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 30,
    maxHeight: Dimensions.get('window').height * 0.85,
  },
  sheetBody: {
    flexDirection: 'column',
    width: '100%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetMetaText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'left',
    marginTop: 10,
  },
  sheetTimeStr: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'left',
    marginTop: 4,
  },
  sheetDetailSection: {
    marginTop: 16,
    alignItems: 'flex-start',
  },
  sheetSectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  sheetSectionVal: {
    fontSize: 13.5,
    marginTop: 2,
    textAlign: 'left',
  },
  deleteButton: {
    paddingVertical: 12,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginTop: 10,
  },
  deleteButtonText: {
    fontWeight: '700',
    fontSize: 13,
  },
  inputGroup: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    width: '100%',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    width: '100%',
  },
  inputGroupRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 12,
  },
  advancedToggleRow: {
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  advancedToggleText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  advancedFields: {
    flexDirection: 'column',
    width: '100%',
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalBtnSec: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalBtnPrim: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  presetButtonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
  },
  presetSelectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  presetSelectText: {
    fontSize: 11,
    fontWeight: '700',
  },
  assignmentsListWrapper: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginVertical: 12,
    alignItems: 'flex-start',
    width: '100%',
  },
  assignmentsHeader: {
    fontSize: 9,
    fontWeight: '800',
    marginBottom: 8,
  },
  assignmentBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: Dimensions.get('window').width - 80,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 6,
  },
  assignmentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  }
});
