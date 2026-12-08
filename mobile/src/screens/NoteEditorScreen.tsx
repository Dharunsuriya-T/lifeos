import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { Note, Goal } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';
import { generateUuid } from '../utils/uuid';

interface Props {
  route: any;
  navigation: any;
  sync: any;
}

export default function NoteEditorScreen({ route, navigation, sync }: Props) {
  const { noteId } = route.params || {};
  const { notes, goals, saveNote } = sync;
  const { colors } = useTheme();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Personal');
  const [goalId, setGoalId] = useState('');
  
  // New note state flags
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [tags, setTags] = useState('');

  // Cursor Selection state
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const textInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (noteId) {
      const note = notes.find((n: Note) => n.id === noteId);
      if (note) {
        setTitle(note.title);
        setContent(note.content || '');
        setCategory(note.category || 'Personal');
        setGoalId(note.goalId || '');
        setIsPinned(note.isPinned || false);
        setIsFavorite(note.isFavorite || false);
        setIsArchived(note.isArchived || false);
        setTags(note.tags || '');
      }
    }
  }, [noteId, notes]);

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a note title.');
      return;
    }

    const noteData: Note = {
      id: noteId || generateUuid(),
      title: title.trim(),
      content: content,
      category: category.trim(),
      goalId: goalId || undefined,
      isPinned,
      isFavorite,
      isArchived,
      tags: tags.trim() || undefined,
      createdAt: noteId ? undefined : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveNote(noteData);
    navigation.goBack();
  };

  const handleInsertTag = (tagOpen: string, tagClose: string) => {
    const { start, end } = selection;
    const before = content.substring(0, start);
    const selected = content.substring(start, end);
    const after = content.substring(end);

    const newContent = `${before}${tagOpen}${selected}${tagClose}${after}`;
    setContent(newContent);

    setTimeout(() => {
      const newCursor = start + tagOpen.length + selected.length + tagClose.length;
      textInputRef.current?.setNativeProps({
        selection: { start: newCursor, end: newCursor }
      });
    }, 100);
  };

  const handleExportWord = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please save the note with a title first.');
      return;
    }

    try {
      const cleanFilename = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.doc`;
      const tempFileUri = `${FileSystem.documentDirectory}${cleanFilename}`;

      const wordHtml = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
          <title>${title}</title>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; padding: 20px; }
            h1 { color: #6366f1; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
            h2 { color: #4f46e5; margin-top: 16px; }
            ul { padding-left: 20px; }
            li { margin-bottom: 6px; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <p><strong>Category:</strong> ${category}</p>
          <hr/>
          <div>${content}</div>
        </body>
        </html>
      `;

      await FileSystem.writeAsStringAsync(tempFileUri, wordHtml, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(tempFileUri, {
          mimeType: 'application/msword',
          dialogTitle: `Export "${title}" as Word Document`,
        });
      } else {
        Alert.alert('Sharing Unavailable', 'Native sharing is not supported on this device.');
      }
    } catch (err: any) {
      console.error('Word export failed', err);
      Alert.alert('Export Failed', 'An error occurred during Word export.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      {/* Editor Custom Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backBtnText, { color: colors.textMuted }]}>Close</Text>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleExportWord} style={[styles.exportBtn, { borderColor: colors.success }]}>
            <Text style={[styles.exportBtnText, { color: colors.success }]}>Export Word</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
            <Text style={styles.saveBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Title Input */}
        <TextInput
          style={[styles.titleInput, { color: colors.text, borderBottomColor: colors.surfaceBorder }]}
          value={title}
          onChangeText={setTitle}
          placeholder="Note Title"
          placeholderTextColor={colors.textMuted}
        />

        {/* Category & Tags Row */}
        <View style={[styles.metaRow, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.metaCol}>
            <Text style={[styles.metaLabel, { color: colors.primary }]}>Category</Text>
            <TextInput
              style={[styles.metaInput, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
              value={category}
              onChangeText={setCategory}
              placeholder="e.g. Work"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={styles.metaCol}>
            <Text style={[styles.metaLabel, { color: colors.primary }]}>Tags (comma-separated)</Text>
            <TextInput
              style={[styles.metaInput, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
              value={tags}
              onChangeText={setTags}
              placeholder="e.g. ideas, draft, work"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {/* Goal Link Select */}
          <View style={styles.metaCol}>
            <Text style={[styles.metaLabel, { color: colors.primary }]}>Link Goal</Text>
            <ScrollView horizontal style={styles.linkScroll} showsHorizontalScrollIndicator={false}>
              <TouchableOpacity
                style={[styles.linkBtn, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }, !goalId && { borderColor: colors.primary, backgroundColor: colors.primaryLight }]}
                onPress={() => setGoalId('')}
              >
                <Text style={[styles.linkBtnText, { color: colors.textMuted }, !goalId && { color: colors.primary, fontWeight: 'bold' }]}>None</Text>
              </TouchableOpacity>
              {goals.map((g: Goal) => (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.linkBtn, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }, goalId === g.id && { borderColor: colors.primary, backgroundColor: colors.primaryLight }]}
                  onPress={() => setGoalId(g.id)}
                >
                  <Text style={[styles.linkBtnText, { color: colors.textMuted }, goalId === g.id && { color: colors.primary, fontWeight: 'bold' }]}>{g.title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Toggles section for Pin, Favorite, Archive */}
        <View style={[styles.metaRow, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, gap: 14 }]}>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Pin Note to Top</Text>
            <Switch value={isPinned} onValueChange={setIsPinned} trackColor={{ true: colors.primary }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Mark as Favorite</Text>
            <Switch value={isFavorite} onValueChange={setIsFavorite} trackColor={{ true: colors.warning }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Archive Note</Text>
            <Switch value={isArchived} onValueChange={setIsArchived} trackColor={{ true: colors.danger }} />
          </View>
        </View>

        {/* Formatting Helper Toolbar */}
        <View style={[styles.toolbar, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<b>', '</b>')}>
            <Text style={[styles.toolTextBold, { color: colors.text }]}>B</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<i>', '</i>')}>
            <Text style={[styles.toolTextItalic, { color: colors.text }]}>I</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<u>', '</u>')}>
            <Text style={[styles.toolTextUnderline, { color: colors.text }]}>U</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<h1>', '</h1>')}>
            <Text style={[styles.toolText, { color: colors.text }]}>H1</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<h2>', '</h2>')}>
            <Text style={[styles.toolText, { color: colors.text }]}>H2</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={() => handleInsertTag('<ul><li>', '</li></ul>')}>
            <Text style={[styles.toolText, { color: colors.text }]}>• Bullet</Text>
          </TouchableOpacity>
        </View>

        {/* Content Body Editor */}
        <TextInput
          ref={textInputRef}
          style={[styles.editorInput, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, color: colors.text }]}
          multiline
          value={content}
          onChangeText={setContent}
          placeholder="Start writing..."
          placeholderTextColor={colors.textMuted}
          onSelectionChange={({ nativeEvent }) => setSelection(nativeEvent.selection)}
          autoCapitalize="sentences"
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
    padding: 16,
    paddingTop: 48, // Safe area padding
    borderBottomWidth: 1,
  },
  backBtn: {
    paddingVertical: 6,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  exportBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  exportBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  saveBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 280,
  },
  titleInput: {
    fontSize: 22,
    fontWeight: 'bold',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  metaRow: {
    flexDirection: 'column',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  metaCol: {
    gap: 4,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaInput: {
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  linkScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  linkBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 6,
  },
  linkBtnText: {
    fontSize: 11,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  toolbar: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 4,
    gap: 4,
  },
  toolBtn: {
    flex: 1,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
  },
  toolText: {
    fontSize: 11.5,
    fontWeight: 'bold',
  },
  toolTextBold: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  toolTextItalic: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  toolTextUnderline: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  editorInput: {
    minHeight: 250,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
});
