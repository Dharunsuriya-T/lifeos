import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import type { Note } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
  onNavigate: (screen: string, params?: any) => void;
}

export default function NotesScreen({ sync, onNavigate }: Props) {
  const { notes, deleteEntity, saveNote } = sync;
  const { colors } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'title'>('updated');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Dynamically extract categories from current notes
  const categoriesList = useMemo(() => {
    const categories = new Set<string>();
    notes.forEach((note: Note) => {
      if (note.category) categories.add(note.category);
    });
    return ['ALL', ...Array.from(categories)];
  }, [notes]);

  // Extract all tags from current notes
  const tagsList = useMemo(() => {
    const tagsSet = new Set<string>();
    notes.forEach((note: Note) => {
      if (note.tags) {
        note.tags.split(',').forEach((t) => {
          const trimmed = t.trim();
          if (trimmed) tagsSet.add(trimmed);
        });
      }
    });
    return Array.from(tagsSet);
  }, [notes]);

  const handleDelete = (id: string) => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteEntity('notes', id),
      },
    ]);
  };

  const togglePin = (note: Note) => {
    saveNote({
      ...note,
      isPinned: !note.isPinned,
      updatedAt: new Date().toISOString()
    });
  };

  const toggleFavorite = (note: Note) => {
    saveNote({
      ...note,
      isFavorite: !note.isFavorite,
      updatedAt: new Date().toISOString()
    });
  };

  const filteredNotes = useMemo(() => {
    return notes
      .filter((note: Note) => {
        // Filter by archive state
        const matchesArchive = showArchived ? note.isArchived : !note.isArchived;
        if (!matchesArchive) return false;

        // Filter by search text
        const matchesSearch =
          note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (note.content && note.content.toLowerCase().includes(searchQuery.toLowerCase()));
        if (!matchesSearch) return false;

        // Filter by category
        const noteCat = note.category || 'Unclassified';
        const matchesCategory = selectedCategory === 'ALL' || noteCat.toLowerCase() === selectedCategory.toLowerCase();
        if (!matchesCategory) return false;

        // Filter by tag
        if (selectedTag) {
          const noteTags = note.tags ? note.tags.split(',').map(t => t.trim().toLowerCase()) : [];
          if (!noteTags.includes(selectedTag.toLowerCase())) return false;
        }

        return true;
      })
      .sort((a: Note, b: Note) => {
        // Pinned notes always go first
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;

        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        } else if (sortBy === 'created') {
          const aTime = new Date(a.createdAt || 0).getTime();
          const bTime = new Date(b.createdAt || 0).getTime();
          return bTime - aTime;
        } else {
          // default 'updated'
          const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return bTime - aTime;
        }
      });
  }, [notes, showArchived, searchQuery, selectedCategory, selectedTag, sortBy]);

  const stripHtml = (html?: string) => {
    if (!html) return '';
    return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.surfaceBorder }]}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Notes</Text>
          <Text style={[styles.subtext, { color: colors.textMuted }]}>Pin, tag, and synchronize files.</Text>
        </View>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.primary }]}
          onPress={() => onNavigate('NoteEditor', { noteId: null })}
        >
          <Text style={styles.addButtonText}>+ New Note</Text>
        </TouchableOpacity>
      </View>

      {/* Control row (Active vs Archived, Sort options) */}
      <View style={styles.controlRow}>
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

        <View style={styles.sortSelector}>
          {(['updated', 'title'] as const).map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.sortBtn, sortBy === mode && { borderBottomColor: colors.primary }]}
              onPress={() => setSortBy(mode)}
            >
              <Text style={[styles.sortBtnText, { color: colors.textMuted }, sortBy === mode && { color: colors.text, fontWeight: '700' }]}>
                {mode === 'updated' ? 'Recent' : 'A-Z'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, color: colors.text }]}
          placeholder="Search notes..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Category Scroll Filter */}
      {categoriesList.length > 1 && (
        <View style={styles.categoriesWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesRow}>
            {categoriesList.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryBtn,
                  { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
                  selectedCategory === cat && { backgroundColor: colors.primary, borderColor: colors.primary }
                ]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryBtnText,
                    { color: colors.textMuted },
                    selectedCategory === cat && { color: '#ffffff' },
                  ]}
                >
                  {cat.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Tags Filters Row */}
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

      {/* Notes Grid */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {filteredNotes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>No notes found.</Text>
            <TouchableOpacity
              style={[styles.createBtn, { borderColor: colors.primary }]}
              onPress={() => onNavigate('NoteEditor', { noteId: null })}
            >
              <Text style={[styles.createBtnText, { color: colors.primary }]}>Write first note</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredNotes.map((note: Note) => (
              <TouchableOpacity
                key={note.id}
                style={[styles.noteCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
                onPress={() => onNavigate('NoteEditor', { noteId: note.id })}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                    {note.isPinned && <Text style={{ fontSize: 9, color: colors.primary, fontWeight: '700' }}>PIN</Text>}
                    {note.isFavorite && <Text style={{ fontSize: 9, color: colors.warning, fontWeight: '700' }}>FAV</Text>}
                    <Text style={[styles.tag, { backgroundColor: colors.primaryLight, color: colors.primary }]}>
                      {note.category || 'Unclassified'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(note.id)} style={styles.deleteBtn}>
                    <Text style={[styles.deleteBtnText, { color: colors.textMuted }]}>✕</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={2}>
                  {note.title}
                </Text>
                
                <Text style={[styles.noteSnippet, { color: colors.textMuted }]} numberOfLines={3}>
                  {stripHtml(note.content)}
                </Text>

                {note.tags ? (
                  <Text style={[styles.cardTagsText, { color: colors.accent }]} numberOfLines={1}>
                    {note.tags.split(',').map(t => `#${t.trim()}`).join(' ')}
                  </Text>
                ) : null}

                <View style={styles.cardFooter}>
                  {note.updatedAt && (
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {new Date(note.updatedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  )}
                  
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity onPress={() => togglePin(note)} style={{ padding: 2 }}>
                      <Text style={{ fontSize: 11, color: note.isPinned ? colors.primary : colors.textMuted, fontWeight: '700' }}>Pin</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => toggleFavorite(note)} style={{ padding: 2 }}>
                      <Text style={{ fontSize: 11, color: note.isFavorite ? colors.warning : colors.textMuted, fontWeight: '700' }}>Fav</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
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
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 12,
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
  sortSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  sortBtn: {
    paddingBottom: 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  sortBtnText: {
    fontSize: 12,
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
  categoriesWrapper: {
    paddingHorizontal: 20,
    marginTop: 12,
  },
  categoriesRow: {
    gap: 8,
  },
  categoryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  categoryBtnText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  tagsContainer: {
    paddingHorizontal: 20,
    marginTop: 8,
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
    paddingBottom: 40,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  noteCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    minHeight: 160,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tag: {
    fontSize: 8.5,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  deleteBtn: {
    padding: 2,
  },
  deleteBtnText: {
    fontSize: 12,
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  noteSnippet: {
    fontSize: 11.5,
    lineHeight: 15,
    flex: 1,
  },
  cardTagsText: {
    fontSize: 9.5,
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(148, 163, 184, 0.1)',
    paddingTop: 6,
  },
  dateText: {
    fontSize: 9.5,
    fontWeight: '600',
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
});
