import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Switch } from 'react-native';
import type { Journal } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';
import { generateUuid } from '../utils/uuid';

interface Props {
  sync: any;
}

const MOODS = [
  { val: '1', emoji: '1', label: 'Very Low' },
  { val: '2', emoji: '2', label: 'Low' },
  { val: '3', emoji: '3', label: 'Neutral' },
  { val: '4', emoji: '4', label: 'Positive' },
  { val: '5', emoji: '5', label: 'Excellent' },
];

const ENERGIES = [
  { val: '1', emoji: '1', label: 'Exhausted' },
  { val: '2', emoji: '2', label: 'Low' },
  { val: '3', emoji: '3', label: 'Good' },
  { val: '4', emoji: '4', label: 'High' },
  { val: '5', emoji: '5', label: 'Peak' },
];

export default function JournalScreen({ sync }: Props) {
  const { journals, saveJournal, deleteEntity } = sync;
  const { colors } = useTheme();

  // Tab views
  const [viewMode, setViewMode] = useState<'timeline' | 'calendar'>('timeline');
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Calendar states
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth()); // 0-11

  // Modal / Form state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingJournal, setEditingJournal] = useState<Journal | null>(null);

  // Form states
  const [entryDate, setEntryDate] = useState('');
  const [title, setTitle] = useState('');
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [gratitude, setGratitude] = useState('');
  const [mood, setMood] = useState('3');
  const [energyLevel, setEnergyLevel] = useState('3');
  const [tags, setTags] = useState('');
  const [isArchived, setIsArchived] = useState(false);

  const getLocalDateStr = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const handleOpenAdd = (targetDate?: string) => {
    setEditingJournal(null);
    setEntryDate(targetDate || getLocalDateStr());
    setTitle('');
    setWins('');
    setChallenges('');
    setLessonsLearned('');
    setGratitude('');
    setMood('3');
    setEnergyLevel('3');
    setTags('');
    setIsArchived(false);
    setModalVisible(true);
  };

  const handleOpenEdit = (journal: Journal) => {
    setEditingJournal(journal);
    setEntryDate(journal.entryDate);
    setTitle(journal.title || '');
    setWins(journal.wins || '');
    setChallenges(journal.challenges || '');
    setLessonsLearned(journal.lessonsLearned || '');
    setGratitude(journal.gratitude || '');
    setMood(journal.mood || '3');
    setEnergyLevel(journal.energyLevel || '3');
    setTags(journal.tags || '');
    setIsArchived(journal.isArchived || false);
    setModalVisible(true);
  };

  const handleSave = () => {
    if (!entryDate.trim()) {
      Alert.alert('Error', 'Please enter a valid date.');
      return;
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(entryDate.trim())) {
      Alert.alert('Error', 'Date must be formatted as YYYY-MM-DD');
      return;
    }

    const todayStr = getLocalDateStr();
    if (entryDate.trim() > todayStr) {
      Alert.alert('Error', 'Cannot write a journal entry for a future date.');
      return;
    }

    const journalData: Journal = {
      id: editingJournal?.id || generateUuid(),
      entryDate: entryDate.trim(),
      title: title.trim() || undefined,
      wins: wins.trim(),
      challenges: challenges.trim(),
      lessonsLearned: lessonsLearned.trim(),
      gratitude: gratitude.trim(),
      mood,
      energyLevel,
      tags: tags.trim() || undefined,
      isArchived: isArchived,
      createdAt: editingJournal?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveJournal(journalData);
    setModalVisible(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Entry', 'Are you sure you want to delete this journal entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteEntity('journals', id),
      },
    ]);
  };

  const toggleArchiveStatus = (journal: Journal) => {
    saveJournal({
      ...journal,
      isArchived: !journal.isArchived,
      updatedAt: new Date().toISOString(),
    });
  };

  const getMoodEmoji = (val: string) => {
    const found = MOODS.find((m) => m.val === val);
    return found ? `${found.emoji} (${found.label})` : '3 (Neutral)';
  };

  const getEnergyEmoji = (val: string) => {
    const found = ENERGIES.find((e) => e.val === val);
    return found ? `${found.emoji} (${found.label})` : '3 (Good)';
  };

  // Filter journals
  const filteredJournals = useMemo(() => {
    return journals
      .filter((j: Journal) => {
        // Archive check
        const matchesArchive = showArchived ? j.isArchived : !j.isArchived;
        if (!matchesArchive) return false;

        // Search text check
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          (j.title && j.title.toLowerCase().includes(query)) ||
          j.wins.toLowerCase().includes(query) ||
          j.challenges.toLowerCase().includes(query) ||
          j.lessonsLearned.toLowerCase().includes(query) ||
          j.gratitude.toLowerCase().includes(query);
        if (!matchesSearch) return false;

        // Tag check
        if (selectedTag) {
          const journalTags = j.tags ? j.tags.split(',').map(t => t.trim().toLowerCase()) : [];
          if (!journalTags.includes(selectedTag.toLowerCase())) return false;
        }

        return true;
      })
      .sort((a: Journal, b: Journal) => b.entryDate.localeCompare(a.entryDate));
  }, [journals, showArchived, searchQuery, selectedTag]);

  // Extract tags list
  const tagsList = useMemo(() => {
    const tagsSet = new Set<string>();
    journals.forEach((j: Journal) => {
      if (j.tags) {
        j.tags.split(',').forEach((t) => {
          const trimmed = t.trim();
          if (trimmed) tagsSet.add(trimmed);
        });
      }
    });
    return Array.from(tagsSet);
  }, [journals]);

  // Calendar Helpers
  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const calendarDaysList = useMemo(() => {
    const daysCount = daysInMonth(currentYear, currentMonth);
    const startOffset = firstDayOfMonth(currentYear, currentMonth);
    const arr = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let i = 1; i <= daysCount; i++) arr.push(i);
    return arr;
  }, [currentYear, currentMonth]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.surfaceBorder }]}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Reflective Journal</Text>
          <Text style={[styles.subtext, { color: colors.textMuted }]}>Reflect daily and track moods.</Text>
        </View>
        <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primary }]} onPress={() => handleOpenAdd()}>
          <Text style={styles.addButtonText}>+ Log Today</Text>
        </TouchableOpacity>
      </View>

      {/* Segmented Controls (Timeline vs Calendar, Active vs Archived) */}
      <View style={styles.tabControlRow}>
        <View style={styles.viewTabs}>
          <TouchableOpacity
            style={[styles.tabBtn, viewMode === 'timeline' && { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
            onPress={() => setViewMode('timeline')}
          >
            <Text style={[styles.tabBtnText, { color: colors.textMuted }, viewMode === 'timeline' && { color: colors.primary }]}>Timeline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, viewMode === 'calendar' && { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
            onPress={() => setViewMode('calendar')}
          >
            <Text style={[styles.tabBtnText, { color: colors.textMuted }, viewMode === 'calendar' && { color: colors.primary }]}>Calendar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.archiveToggles}>
          <TouchableOpacity
            style={[styles.toggleBtn, !showArchived && { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
            onPress={() => setShowArchived(false)}
          >
            <Text style={[styles.toggleBtnText, { color: colors.textMuted }, !showArchived && { color: colors.primary }]}>Active</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, showArchived && { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
            onPress={() => setShowArchived(true)}
          >
            <Text style={[styles.toggleBtnText, { color: colors.textMuted }, showArchived && { color: colors.primary }]}>Archived</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search and Tags Filters */}
      {viewMode === 'timeline' && (
        <View style={{ gap: 8 }}>
          <View style={styles.searchContainer}>
            <TextInput
              style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, color: colors.text }]}
              placeholder="Search reflections..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {tagsList.length > 0 && (
            <View style={styles.tagsContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagsRow}>
                {tagsList.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.tagBtn,
                      { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
                      selectedTag === tag && { backgroundColor: colors.accent, borderColor: colors.accent }
                    ]}
                    onPress={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  >
                    <Text style={[styles.tagBtnText, { color: colors.textMuted }, selectedTag === tag && { color: '#ffffff' }]}>
                      #{tag}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      )}

      {/* Content Rendering */}
      {viewMode === 'timeline' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {filteredJournals.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>✍️ No journal entries found.</Text>
              <TouchableOpacity style={[styles.createBtn, { borderColor: colors.primary }]} onPress={() => handleOpenAdd()}>
                <Text style={[styles.createBtnText, { color: colors.primary }]}>Start today's reflection</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredJournals.map((journal: Journal) => (
              <View key={journal.id} style={[styles.journalCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dateText, { color: colors.text }]}>
                      {new Date(journal.entryDate).toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                    
                    {journal.title ? (
                      <Text style={[styles.cardTitleText, { color: colors.primary }]}>{journal.title}</Text>
                    ) : null}

                    <View style={styles.badgesRow}>
                      <View style={[styles.emojiBadge, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                        <Text style={[styles.badgeText, { color: colors.textMuted }]}>Mood: {getMoodEmoji(journal.mood)}</Text>
                      </View>
                      <View style={[styles.emojiBadge, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                        <Text style={[styles.badgeText, { color: colors.textMuted }]}>Energy: {getEnergyEmoji(journal.energyLevel)}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity onPress={() => handleOpenEdit(journal)} style={styles.actionBtn}>
                      <Text style={[styles.actionText, { color: colors.textMuted }]}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => toggleArchiveStatus(journal)} style={styles.actionBtn}>
                      <Text style={[styles.actionText, { color: colors.accent }]}>
                        {journal.isArchived ? 'Restore' : 'Archive'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(journal.id)} style={styles.actionBtn}>
                      <Text style={[styles.actionText, { color: colors.danger }]}>✕</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {journal.tags ? (
                  <Text style={[styles.journalTagsText, { color: colors.accent }]}>
                    {journal.tags.split(',').map(t => `#${t.trim()}`).join(' ')}
                  </Text>
                ) : null}

                {/* Journal Contents */}
                <View style={[styles.cardBody, { borderTopColor: colors.surfaceBorder }]}>
                  {journal.wins ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionLabel, { color: colors.primary }]}>🏆 Wins & Achievements</Text>
                      <Text style={[styles.sectionBody, { color: colors.text }]}>{journal.wins}</Text>
                    </View>
                  ) : null}

                  {journal.challenges ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionLabel, { color: colors.primary }]}>⚠️ Obstacles & Challenges</Text>
                      <Text style={[styles.sectionBody, { color: colors.text }]}>{journal.challenges}</Text>
                    </View>
                  ) : null}

                  {journal.lessonsLearned ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionLabel, { color: colors.primary }]}>💡 Lessons Learned</Text>
                      <Text style={[styles.sectionBody, { color: colors.text }]}>{journal.lessonsLearned}</Text>
                    </View>
                  ) : null}

                  {journal.gratitude ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionLabel, { color: colors.primary }]}>💖 Gratitude</Text>
                      <Text style={[styles.sectionBody, { color: colors.text, fontStyle: 'italic' }]}>"{journal.gratitude}"</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        /* CALENDAR VIEW GRID */
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={[styles.calendarCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <View style={styles.calendarMonthHeader}>
              <TouchableOpacity onPress={handlePrevMonth} style={styles.calNavBtn}>
                <Text style={{ fontSize: 18, color: colors.primary }}>◀</Text>
              </TouchableOpacity>
              <Text style={[styles.calendarTitle, { color: colors.text }]}>
                {monthNames[currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={handleNextMonth} style={styles.calNavBtn}>
                <Text style={{ fontSize: 18, color: colors.primary }}>▶</Text>
              </TouchableOpacity>
            </View>

            {/* Weekdays header */}
            <View style={styles.weekdaysHeader}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((wd, i) => (
                <Text key={i} style={[styles.weekdayLabel, { color: colors.textMuted }]}>{wd}</Text>
              ))}
            </View>

            {/* Calendar days cells */}
            <View style={styles.calendarGrid}>
              {calendarDaysList.map((day, idx) => {
                if (day === null) {
                  return <View key={`empty-${idx}`} style={styles.calendarDayCell} />;
                }

                const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                
                // Find matching active (non-archived) logs for this day
                const matches = journals.filter((j: Journal) => j.entryDate === dateStr && !j.isArchived);
                const hasLogs = matches.length > 0;

                return (
                  <TouchableOpacity
                    key={day}
                    style={[
                      styles.calendarDayCell,
                      hasLogs && { backgroundColor: colors.primaryLight, borderRadius: 10, borderWidth: 1, borderColor: colors.primary }
                    ]}
                    onPress={() => {
                      if (hasLogs) {
                        setSearchQuery(dateStr);
                        setViewMode('timeline');
                      } else {
                        handleOpenAdd(dateStr);
                      }
                    }}
                  >
                    <Text style={[styles.dayCellText, { color: colors.text }, hasLogs && { color: colors.primary }]}>
                      {day}
                    </Text>
                    {hasLogs && <View style={[styles.dotIndicator, { backgroundColor: colors.primary }]} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      )}

      {/* Daily Reflection Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={[styles.modalScroll, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]} contentContainerStyle={styles.modalContent}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Daily Reflection Log</Text>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Entry Date (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={entryDate}
                onChangeText={setEntryDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Entry Title (Optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Morning Retrospective"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            {/* Mood selector */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>How is your Mood today?</Text>
              <View style={[styles.emojiRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                {MOODS.map((item) => (
                  <TouchableOpacity
                    key={item.val}
                    style={[styles.emojiBtn, mood === item.val && { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: colors.primary }]}
                    onPress={() => setMood(item.val)}
                  >
                    <Text style={[styles.emojiLarge, { color: colors.text }]}>{item.emoji}</Text>
                    <Text style={[styles.emojiLabel, { color: colors.textMuted }, mood === item.val && { color: colors.primary }]}>
                      {item.label.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Energy selector */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>How is your Energy today?</Text>
              <View style={[styles.emojiRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                {ENERGIES.map((item) => (
                  <TouchableOpacity
                    key={item.val}
                    style={[styles.emojiBtn, energyLevel === item.val && { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: colors.primary }]}
                    onPress={() => setEnergyLevel(item.val)}
                  >
                    <Text style={[styles.emojiLarge, { color: colors.text }]}>{item.emoji}</Text>
                    <Text style={[styles.emojiLabel, { color: colors.textMuted }, energyLevel === item.val && { color: colors.primary }]}>
                      {item.label.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Wins & Accomplishments</Text>
              <TextInput
                style={[styles.input, styles.textArea, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                multiline
                numberOfLines={3}
                value={wins}
                onChangeText={setWins}
                placeholder="What went well today? What did you achieve?"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Obstacles & Challenges</Text>
              <TextInput
                style={[styles.input, styles.textArea, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                multiline
                numberOfLines={3}
                value={challenges}
                onChangeText={setChallenges}
                placeholder="What bottlenecks did you encounter? What held you back?"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Lessons Learned</Text>
              <TextInput
                style={[styles.input, styles.textArea, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                multiline
                numberOfLines={3}
                value={lessonsLearned}
                onChangeText={setLessonsLearned}
                placeholder="What did you learn today? What will you do differently?"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Gratitude</Text>
              <TextInput
                style={[styles.input, styles.textArea, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                multiline
                numberOfLines={2}
                value={gratitude}
                onChangeText={setGratitude}
                placeholder="What are you grateful for today?"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Tags (comma-separated)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={tags}
                onChangeText={setTags}
                placeholder="e.g. review, gratitude, daily"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.label, { color: colors.text }]}>📦 Archive Entry</Text>
              <Switch value={isArchived} onValueChange={setIsArchived} trackColor={{ true: colors.danger }} />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save Entry</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
    alignItems: 'center',
    padding: 20,
    paddingTop: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  subtext: {
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  tabControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 12,
  },
  viewTabs: {
    flexDirection: 'row',
    gap: 4,
  },
  tabBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabBtnText: {
    fontSize: 12.5,
    fontWeight: 'bold',
  },
  archiveToggles: {
    flexDirection: 'row',
    gap: 6,
  },
  toggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  toggleBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginTop: 10,
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  tagsContainer: {
    paddingHorizontal: 20,
  },
  tagsRow: {
    gap: 6,
  },
  tagBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  tagBtnText: {
    fontSize: 10,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 16,
    width: '100%',
  },
  emptyText: {
    fontSize: 15,
  },
  createBtn: {
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  createBtnText: {
    fontWeight: 'bold',
  },
  journalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dateText: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  cardTitleText: {
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 4,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  emojiBadge: {
    borderWidth: 0.5,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: 'bold',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  actionBtn: {
    padding: 2,
  },
  actionText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  journalTagsText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: -4,
  },
  cardBody: {
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  section: {
    gap: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  sectionBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  calendarCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  calendarMonthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calNavBtn: {
    padding: 8,
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  weekdaysHeader: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(148, 163, 184, 0.1)',
    paddingBottom: 8,
  },
  weekdayLabel: {
    fontSize: 11.5,
    fontWeight: 'bold',
    width: 32,
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  calendarDayCell: {
    width: '12.5%', // Approx 7 columns with gaps
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dayCellText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  dotIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 22, 0.85)',
  },
  modalScroll: {
    width: '90%',
    marginVertical: 40,
    borderWidth: 1,
    borderRadius: 20,
  },
  modalContent: {
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textArea: {
    height: 70,
    paddingTop: 8,
    textAlignVertical: 'top',
  },
  emojiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    padding: 6,
  },
  emojiBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    borderColor: 'transparent',
  },
  emojiLarge: {
    fontSize: 22,
  },
  emojiLabel: {
    fontSize: 8.5,
    marginTop: 4,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 12,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cancelBtnText: {
    fontWeight: '600',
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  saveBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});
