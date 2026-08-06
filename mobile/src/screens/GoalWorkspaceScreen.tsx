import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Switch } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { Goal, Roadmap, RoadmapNode, Task, Note } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  route: any;
  navigation: any;
  sync: any;
}

const MARKETPLACE_TEMPLATES = [
  {
    id: "tpl-backend",
    title: "Backend Developer (Java Stack)",
    description: "Master corporate enterprise server development from foundations to cloud scaling.",
    isStatic: true,
    nodes: [
      { title: "Java & OOP Basics", description: "Learn variables, classes, inheritance, polymorphism.", resources: "- [Java Tutorials](https://dev.java/learn/)\n- [OOP Guide](https://www.geeksforgeeks.org/oop/)" },
      { title: "Java Collections & Streams", description: "Master Lists, Sets, Maps, Lambdas, and Stream APIs.", resources: "- [Collections Overview](https://docs.oracle.com/)" },
      { title: "Relational DBs & PostgreSQL", description: "Study SQL, indexing, joins, transactions, and foreign keys.", resources: "- [Postgres Tutorial](https://postgres.com)" },
      { title: "Spring Boot Foundations", description: "Spring IoC, dependency injection, and spring mvc rest controllers.", resources: "- [Spring Guides](https://spring.io/)" },
      { title: "Spring Security & JWT", description: "Configure token authentication, cors filters, and password encoders.", resources: "- [Spring Security Core](https://spring.io/)" },
      { title: "Docker Containerization", description: "Write Dockerfiles and compose databases and backends together.", resources: "- [Docker Docs](https://docker.com)" },
      { title: "AWS Deployment", description: "Deploy backends on AWS EC2 or ECS and configure RDS databases.", resources: "- [AWS Server Tutorial](https://aws.amazon.com)" }
    ]
  },
  {
    id: "tpl-frontend",
    title: "Modern Frontend Developer",
    description: "Master React, TypeScript, and modern styling architectures.",
    isStatic: true,
    nodes: [
      { title: "HTML5 & Semantic Structure", description: "Master semantic tags, accessibility (a11y), and DOM.", resources: "- [MDN HTML Guide](https://developer.mozilla.org/)" },
      { title: "Vanilla CSS & Responsive Design", description: "Flexbox, Grid, Custom Properties, Media Queries.", resources: "- [CSS Tricks](https://css-tricks.com/)" },
      { title: "Modern ES6 JavaScript", description: "Promises, async/await, fetching, destructuring.", resources: "- [JavaScript Info](https://javascript.info/)" },
      { title: "React & Hooks", description: "Components, JSX, useState, useEffect, custom hooks.", resources: "- [React Docs](https://react.dev/)" },
      { title: "TypeScript Integration", description: "Interfaces, generics, types, config compilation.", resources: "- [TS handbook](https://www.typescriptlang.org/)" },
      { title: "State Management & React Query", description: "Redux Toolkit, Zustand, or TanStack React Query.", resources: "- [React Query Docs](https://tanstack.com/)" }
    ]
  },
  {
    id: "tpl-fitness",
    title: "Marathon Runner Foundation",
    description: "Structured cardiovascular training program for physical endurance.",
    isStatic: true,
    nodes: [
      { title: "Base Building (Weeks 1-4)", description: "Aerobic running, 3-5km easy runs 3 times a week.", resources: "- [Hal Higdon Marathon Plan](https://halhigdon.com)" },
      { title: "Interval Speedwork (Weeks 5-8)", description: "Add interval repeats on track and tempo runs.", resources: "- [Runner World Speedwork](https://runnersworld.com)" },
      { title: "Long Run Scaling (Weeks 9-12)", description: "Gradually scale weekend runs up to 18km.", resources: "- [Endurance Scaling Info](https://runnersworld.com)" },
      { title: "Peak Week & Taper (Weeks 13-16)", description: "Peak run of 32km followed by 3 weeks of volume tapering.", resources: "- [Taper Guide](https://runnersworld.com)" }
    ]
  }
];

export default function GoalWorkspaceScreen({ route, navigation, sync }: Props) {
  const { goalId } = route.params || {};
  const { goals, roadmaps, roadmapNodes, tasks, notes, saveGoal, saveTask, saveNote, saveRoadmap, deleteEntity } = sync;
  const { colors } = useTheme();

  const goal = goals.find((g: Goal) => g.id === goalId);
  const linkedRoadmaps = roadmaps.filter((r: Roadmap) => r.goalId === goalId);
  const mainRoadmaps = linkedRoadmaps.filter((r: Roadmap) => !r.parentRoadmapNodeId);
  
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string | null>(
    mainRoadmaps.length > 0 ? mainRoadmaps[0].id : null
  );

  const activeRoadmap = linkedRoadmaps.find((r: Roadmap) => r.id === selectedRoadmapId) || mainRoadmaps[0];
  
  const activeNodes = activeRoadmap 
    ? roadmapNodes.filter((n: RoadmapNode) => n.roadmapId === activeRoadmap.id).sort((a: any, b: any) => a.orderIndex - b.orderIndex)
    : [];

  const breadcrumbs = React.useMemo(() => {
    const list: { id: string | null; title: string }[] = [];
    let rm = activeRoadmap;
    while (rm) {
      if (rm.parentRoadmapNodeId) {
        const parentNode = roadmapNodes.find((n: RoadmapNode) => n.id === rm.parentRoadmapNodeId);
        if (parentNode) {
          list.unshift({ id: rm.id, title: parentNode.title });
          rm = roadmaps.find((r: Roadmap) => r.id === parentNode.roadmapId) || null;
        } else {
          break;
        }
      } else {
        list.unshift({ id: rm.id, title: 'Root' });
        break;
      }
    }
    return list;
  }, [activeRoadmap, roadmaps, roadmapNodes]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    activeNodes.length > 0 ? activeNodes[0].id : null
  );

  const selectedNode = activeNodes.find((n: RoadmapNode) => n.id === selectedNodeId);

  // Modals
  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Roadmap creation/import states
  const [createRoadmapVisible, setCreateRoadmapVisible] = useState(false);
  const [newRoadmapTitle, setNewRoadmapTitle] = useState('');
  const [newRoadmapDesc, setNewRoadmapDesc] = useState('');
  const [importModalVisible, setImportModalVisible] = useState(false);

  // Step builder editing modals
  const [stepModalVisible, setStepModalVisible] = useState(false);
  const [stepTitle, setStepTitle] = useState('');
  const [stepDesc, setStepDesc] = useState('');
  const [stepResources, setStepResources] = useState('');
  
  const [editStepVisible, setEditStepVisible] = useState(false);
  const [editStepTitle, setEditStepTitle] = useState('');
  const [editStepDesc, setEditStepDesc] = useState('');
  const [editStepResources, setEditStepResources] = useState('');
  const [editStepDeadline, setEditStepDeadline] = useState('');
  const [editStepStatus, setEditStepStatus] = useState<RoadmapNode['status']>('NOT_STARTED');
  const [inspectorVisible, setInspectorVisible] = useState(false);

  useEffect(() => {
    if (mainRoadmaps.length > 0 && !selectedRoadmapId) {
      setSelectedRoadmapId(mainRoadmaps[0].id);
    }
  }, [mainRoadmaps]);

  useEffect(() => {
    if (activeNodes.length > 0 && !selectedNodeId) {
      setSelectedNodeId(activeNodes[0].id);
    }
  }, [activeNodes]);

  if (!goal) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: colors.bg }]}>
        <Text style={[styles.errorText, { color: colors.danger }]}>Goal not found.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { borderColor: colors.primary }]}>
          <Text style={[styles.backBtnText, { color: colors.primary }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleCreateBlankRoadmap = () => {
    if (!newRoadmapTitle.trim()) {
      Alert.alert('Error', 'Please enter a roadmap title.');
      return;
    }

    const newRoadmapId = 'roadmap_' + Math.random().toString(36).substr(2, 9);
    const roadmapData: Roadmap = {
      id: newRoadmapId,
      title: newRoadmapTitle.trim(),
      description: newRoadmapDesc.trim(),
      goalId: goal.id,
      isTemplate: false,
      isPublic: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const initialNodes: RoadmapNode[] = [
      {
        id: 'node_' + Math.random().toString(36).substr(2, 9),
        roadmapId: newRoadmapId,
        title: 'Foundations Step',
        description: 'Define scope, collect resources, and outline targets.',
        resources: '',
        status: 'NOT_STARTED',
        orderIndex: 0,
        progress: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    ];

    saveRoadmap(roadmapData, initialNodes);
    setSelectedRoadmapId(newRoadmapId);
    setSelectedNodeId(initialNodes[0].id);
    setCreateRoadmapVisible(false);
    setNewRoadmapTitle('');
    setNewRoadmapDesc('');
  };

  const handleImportTemplate = (tpl: typeof MARKETPLACE_TEMPLATES[0]) => {
    const newRoadmapId = 'roadmap_' + Math.random().toString(36).substr(2, 9);
    const roadmapData: Roadmap = {
      id: newRoadmapId,
      title: tpl.title,
      description: tpl.description,
      goalId: goal.id,
      isTemplate: false,
      isPublic: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const nodesDataList = tpl.nodes.map((n: any, idx: number) => ({
      id: 'node_' + Math.random().toString(36).substr(2, 9),
      roadmapId: newRoadmapId,
      title: n.title,
      description: n.description,
      resources: n.resources,
      status: 'NOT_STARTED' as const,
      orderIndex: idx,
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    saveRoadmap(roadmapData, nodesDataList);
    setSelectedRoadmapId(newRoadmapId);
    setSelectedNodeId(nodesDataList[0].id);
    setImportModalVisible(false);
  };

  const handleDeleteActiveRoadmap = () => {
    if (!activeRoadmap) return;
    Alert.alert('Delete Roadmap', 'Delete this entire roadmap and all its progress steps?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteEntity('roadmaps', activeRoadmap.id);
          setSelectedRoadmapId(null);
          setSelectedNodeId(null);
        }
      }
    ]);
  };

  const handleAddStep = () => {
    if (!stepTitle.trim() || !activeRoadmap) return;

    const newNode: RoadmapNode = {
      id: 'node_' + Math.random().toString(36).substr(2, 9),
      roadmapId: activeRoadmap.id,
      title: stepTitle.trim(),
      description: stepDesc.trim(),
      resources: stepResources.trim(),
      status: 'NOT_STARTED',
      orderIndex: activeNodes.length,
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedNodes = [...activeNodes, newNode];
    saveRoadmap(activeRoadmap, updatedNodes);
    
    setSelectedNodeId(newNode.id);
    setStepModalVisible(false);
    setStepTitle('');
    setStepDesc('');
    setStepResources('');
  };

  const handleStartEditStep = () => {
    if (!selectedNode) return;
    setEditStepTitle(selectedNode.title);
    setEditStepDesc(selectedNode.description || '');
    setEditStepResources(selectedNode.resources || '');
    setEditStepDeadline(selectedNode.deadline || '');
    setEditStepStatus(selectedNode.status);
    setEditStepVisible(true);
  };

  const handleSaveStepEdit = () => {
    if (!editStepTitle.trim() || !selectedNode || !activeRoadmap) return;

    const rmCreatedDate = activeRoadmap.createdAt ? activeRoadmap.createdAt.split("T")[0] : new Date().toISOString().split("T")[0];
    if (editStepDeadline.trim() && editStepDeadline.trim() < rmCreatedDate) {
      Alert.alert('Error', `Milestone target date cannot be before the roadmap creation date (${rmCreatedDate}).`);
      return;
    }

    const updatedNode: RoadmapNode = {
      ...selectedNode,
      title: editStepTitle.trim(),
      description: editStepDesc.trim(),
      resources: editStepResources.trim(),
      deadline: editStepDeadline.trim() || undefined,
      status: editStepStatus,
      updatedAt: new Date().toISOString(),
    };

    const updatedNodes = activeNodes.map((n: RoadmapNode) => n.id === selectedNode.id ? updatedNode : n);
    saveRoadmap(activeRoadmap, updatedNodes);
    setEditStepVisible(false);
  };

  const handleDeleteStep = () => {
    if (!selectedNode || !activeRoadmap) return;
    Alert.alert('Delete Step', 'Are you sure you want to remove this step?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const remainingNodes = activeNodes.filter((n: RoadmapNode) => n.id !== selectedNode.id);
          saveRoadmap(activeRoadmap, remainingNodes);
          setSelectedNodeId(remainingNodes.length > 0 ? remainingNodes[0].id : null);
          setEditStepVisible(false);
        }
      }
    ]);
  };

  const handleAddNodeTask = () => {
    if (!taskTitle.trim() || !selectedNodeId) return;

    const newTask: Task = {
      id: 'task_' + Math.random().toString(36).substr(2, 9),
      goalId,
      roadmapNodeId: selectedNodeId,
      title: taskTitle.trim(),
      description: '',
      status: 'TODO',
      priority: 'MEDIUM',
      isRecurring: false,
      estimatedTime: 0,
      actualTime: 0,
      lifeArea: goal.lifeArea || 'Career',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveTask(newTask);
    setTaskTitle('');
    setTaskModalVisible(false);
  };

  const handleAddNodeNote = () => {
    if (!noteTitle.trim() || !selectedNodeId) return;

    const newNote: Note = {
      id: 'note_' + Math.random().toString(36).substr(2, 9),
      goalId,
      roadmapNodeId: selectedNodeId,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      category: 'Workspace',
      isArchived: false,
      isPinned: false,
      isFavorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveNote(newNote);
    setNoteTitle('');
    setNoteContent('');
    setNoteModalVisible(false);
  };

  const handleUpdateNodeStatus = (status: RoadmapNode['status']) => {
    if (!selectedNode || !activeRoadmap) return;
    const updated = { ...selectedNode, status, updatedAt: new Date().toISOString() };
    const updatedList = activeNodes.map((n: RoadmapNode) => n.id === selectedNode.id ? updated : n);
    saveRoadmap(activeRoadmap, updatedList);
  };

  const nodeTasks = selectedNode ? tasks.filter((t: Task) => t.roadmapNodeId === selectedNode.id) : [];
  const nodeNotes = selectedNode ? notes.filter((n: Note) => n.roadmapNodeId === selectedNode.id) : [];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backBtnText, { color: colors.textMuted }]}>Close</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>Workspace</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Goal Overview */}
        <View style={[styles.goalCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.tag, { backgroundColor: colors.primaryLight, color: colors.primary }]}>{goal.lifeArea}</Text>
          <Text style={[styles.goalTitle, { color: colors.text }]}>{goal.title}</Text>
          <Text style={[styles.goalDesc, { color: colors.textMuted }]}>{goal.description.replace(/\[Structure: (SIMPLE|CHECKLIST|HIERARCHICAL|ROADMAP)\]\s*/, "")}</Text>
        </View>

        {/* Roadmap Picker & Management */}
        {mainRoadmaps.length > 0 ? (
          <View style={styles.roadmapSelectRow}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>Active Roadmap</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => setCreateRoadmapVisible(true)}>
                  <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700' }}>New</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setImportModalVisible(true)}>
                  <Text style={{ fontSize: 11, color: colors.accent, fontWeight: '700' }}>Import</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleDeleteActiveRoadmap}>
                  <Text style={{ fontSize: 11, color: colors.danger, fontWeight: '700' }}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roadmapTabs}>
              {mainRoadmaps.map((r: Roadmap) => (
                <TouchableOpacity
                  key={r.id}
                  style={[
                    styles.roadmapTab, 
                    { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
                    (selectedRoadmapId === r.id || activeRoadmap.id === r.id) && { borderColor: colors.primary, backgroundColor: colors.primaryLight }
                  ]}
                  onPress={() => {
                    setSelectedRoadmapId(r.id);
                    const rNodes = roadmapNodes.filter((n: RoadmapNode) => n.roadmapId === r.id).sort((a: any, b: any) => a.orderIndex - b.orderIndex);
                    if (rNodes.length > 0) setSelectedNodeId(rNodes[0].id);
                  }}
                >
                  <Text style={[
                    styles.roadmapTabText, 
                    { color: colors.textMuted },
                    (selectedRoadmapId === r.id || activeRoadmap.id === r.id) && { color: colors.primary }
                  ]}>
                    {r.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Sub-Roadmap Breadcrumbs */}
            {breadcrumbs.length > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8, backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.surfaceBorder, marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
                {activeRoadmap?.parentRoadmapNodeId && (
                  <TouchableOpacity 
                    style={{ paddingVertical: 4, paddingHorizontal: 8, backgroundColor: colors.bg, borderRadius: 6, borderWidth: 1, borderColor: colors.surfaceBorder }}
                    onPress={() => {
                      const parentNode = roadmapNodes.find((n: RoadmapNode) => n.id === activeRoadmap.parentRoadmapNodeId);
                      const parentRoadmap = parentNode ? roadmaps.find((r: Roadmap) => r.id === parentNode.roadmapId) : null;
                      setSelectedRoadmapId(parentRoadmap?.id || null);
                      if (parentNode) {
                        setSelectedNodeId(parentNode.id);
                        setInspectorVisible(true);
                      }
                    }}
                  >
                    <Text style={{ color: colors.primary, fontSize: 11, fontWeight: 'bold' }}>Back</Text>
                  </TouchableOpacity>
                )}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <View key={crumb.id || 'root_' + idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {idx > 0 && <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>/</Text>}
                        {isLast ? (
                          <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 11.5 }}>{crumb.title}</Text>
                        ) : (
                          <TouchableOpacity
                            onPress={() => {
                              setSelectedRoadmapId(crumb.id);
                              if (crumb.id) {
                                const rmObj = roadmaps.find((r: Roadmap) => r.id === crumb.id);
                                const parentNode = rmObj && rmObj.parentRoadmapNodeId ? roadmapNodes.find((n: RoadmapNode) => n.id === rmObj.parentRoadmapNodeId) : null;
                                setSelectedNodeId(parentNode ? parentNode.id : null);
                              } else {
                                setSelectedNodeId(null);
                              }
                            }}
                          >
                            <Text style={{ color: colors.primary, fontSize: 11.5, textDecorationLine: 'underline' }}>{crumb.title}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Visual Progress Timeline */}
            {(() => {
              if (!goal.targetDate) return null;
              const start = goal.createdAt ? new Date(goal.createdAt) : new Date();
              const target = new Date(goal.targetDate);
              const today = new Date();
              start.setHours(0, 0, 0, 0);
              today.setHours(0, 0, 0, 0);
              target.setHours(23, 59, 59, 999);

              const totalDays = Math.max(1, Math.ceil((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
              const daysRemaining = Math.max(0, Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
              const daysElapsed = Math.max(0, Math.ceil((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
              const progressPercent = Math.min(100, Math.max(0, (daysElapsed / totalDays) * 100));

              return (
                <View style={{ backgroundColor: colors.surface, borderColor: colors.surfaceBorder, borderWidth: 1, borderRadius: 12, padding: 16, marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: colors.textMuted }}>Timeline Progress</Text>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: colors.textMuted }}>{daysRemaining} d remaining ({totalDays} d total)</Text>
                  </View>

                  <View style={{ height: 16, justifyContent: 'center', marginVertical: 8 }}>
                    <View style={{ height: 4, backgroundColor: colors.surfaceBorder, borderRadius: 2, position: 'absolute', left: 0, right: 0 }} />
                    <View style={{ height: 4, backgroundColor: colors.primary, borderRadius: 2, position: 'absolute', left: 0, width: `${progressPercent}%` }} />
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, position: 'absolute', left: 0, transform: [{ translateX: -4 }] }} />
                    {progressPercent > 0 && progressPercent < 100 && (
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, position: 'absolute', left: `${progressPercent}%`, transform: [{ translateX: -5 }] }} />
                    )}
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: progressPercent >= 100 ? colors.primary : colors.surfaceBorder, position: 'absolute', right: 0, transform: [{ translateX: 4 }] }} />
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    <View>
                      <Text style={{ fontSize: 9, color: colors.textMuted }}>Created</Text>
                      <Text style={{ fontSize: 10, color: colors.text, fontWeight: '600', marginTop: 2 }}>
                        {start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 9, color: colors.textMuted }}>Today</Text>
                      <Text style={{ fontSize: 10, color: colors.accent, fontWeight: '600', marginTop: 2 }}>
                        {today.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 9, color: colors.textMuted }}>Deadline</Text>
                      <Text style={{ fontSize: 10, color: colors.text, fontWeight: '600', marginTop: 2 }}>
                        {target.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })()}
          </View>
        ) : (
          <View style={[styles.emptyContainer, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, borderWidth: 1, borderRadius: 16, padding: 20 }]}>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              Create a visual step-by-step roadmap template to track milestones.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 16 }]}
                onPress={() => setCreateRoadmapVisible(true)}
              >
                <Text style={styles.saveBtnText}>Create Blank</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.accent, paddingVertical: 8, paddingHorizontal: 16 }]}
                onPress={() => setImportModalVisible(true)}
              >
                <Text style={styles.saveBtnText}>Import template</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Steps Timeline Path */}
        {activeNodes.length > 0 && (
          <View style={[styles.timelineCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[styles.cardLabel, { color: colors.primary }]}>Roadmap Steps Path</Text>
              <TouchableOpacity onPress={() => setStepModalVisible(true)}>
                <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700' }}>+ Add Step</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.timelineContainer}>
              <View style={styles.svgLineContainer}>
                <Svg height={60 * activeNodes.length} width="20">
                  <Line
                    x1="10"
                    y1="10"
                    x2="10"
                    y2={60 * activeNodes.length - 20}
                    stroke={colors.surfaceBorder}
                    strokeWidth="3"
                  />
                </Svg>
              </View>

              <View style={styles.nodesList}>
                {activeNodes.map((node: RoadmapNode, idx: number) => {
                  const isActive = selectedNodeId === node.id;
                  const isCompleted = node.status === 'COMPLETED';
                  const isInProgress = node.status === 'IN_PROGRESS';

                  return (
                    <TouchableOpacity
                      key={node.id}
                      style={[
                        styles.nodeItemRow, 
                        isActive && { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, borderWidth: 1, borderRadius: 8 }
                      ]}
                      onPress={() => {
                        setSelectedNodeId(node.id);
                        setInspectorVisible(true);
                      }}
                    >
                      <View style={styles.markerContainer}>
                        <View style={[
                          styles.markerCircle,
                          { backgroundColor: colors.bg, borderColor: colors.surfaceBorder },
                          isCompleted && { backgroundColor: colors.success, borderColor: colors.success },
                          isInProgress && { backgroundColor: colors.primary, borderColor: colors.primary },
                          isActive && { borderColor: colors.text }
                        ]}>
                          <Text style={[styles.orderNumber, { color: colors.textMuted }, (isCompleted || isInProgress) && { color: '#ffffff' }]}>
                            {idx + 1}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.nodeItemDetails}>
                        <Text style={[
                          styles.nodeTitle, 
                          { color: colors.textMuted },
                          isCompleted && styles.lineThrough, 
                          isActive && { color: colors.text }
                        ]} numberOfLines={1}>
                          {node.title}
                        </Text>
                        <Text style={styles.nodeStatusText}>
                          {node.status.replace('_', ' ')}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={{
                          padding: 10,
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                        onPress={() => {
                          const nextStatus = node.status === 'COMPLETED' ? 'NOT_STARTED' : 'COMPLETED';
                          const updated = { ...node, status: nextStatus, updatedAt: new Date().toISOString() };
                          const updatedList = activeNodes.map((n: RoadmapNode) => n.id === node.id ? updated : n);
                          saveRoadmap(activeRoadmap!, updatedList);
                          setSelectedNodeId(node.id);
                        }}
                      >
                        <View style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          borderWidth: 2,
                          borderColor: isCompleted ? colors.success : colors.surfaceBorder,
                          backgroundColor: isCompleted ? colors.success : 'transparent',
                          justifyContent: 'center',
                          alignItems: 'center'
                        }}>
                          {isCompleted && (
                            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff' }} />
                          )}
                        </View>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Step Details Workspace Bottom Sheet Modal */}
        <Modal
          visible={inspectorVisible && !!selectedNode}
          transparent
          animationType="slide"
          onRequestClose={() => setInspectorVisible(false)}
        >
          <View style={styles.modalOverlay}>
            {selectedNode && (
              <View style={[styles.inspectorSheetContent, { backgroundColor: colors.surface }]}>
                <View style={[styles.inspectorSheetHeader, { borderBottomColor: colors.surfaceBorder }]}>
                  <Text style={[styles.inspectorSheetLabel, { color: colors.primary }]}>Step Specifications</Text>
                  <TouchableOpacity onPress={() => setInspectorVisible(false)}>
                    <Text style={[styles.closeText, { color: colors.textMuted }]}>Close</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ marginVertical: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.inspectorSheetTitle, { color: colors.text }]}>{selectedNode.title}</Text>
                    <TouchableOpacity onPress={handleStartEditStep}>
                      <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>Edit Specs</Text>
                    </TouchableOpacity>
                  </View>

                  {selectedNode.description ? (
                    <Text style={[styles.detailDesc, { color: colors.textMuted, marginTop: 8 }]}>
                      {selectedNode.description}
                    </Text>
                  ) : null}

                  {selectedNode.resources ? (
                    <Text style={[styles.detailResources, { color: colors.primary, marginTop: 8 }]}>
                      Links: {selectedNode.resources}
                    </Text>
                  ) : null}

                  {selectedNode.deadline ? (
                    <Text style={{ fontSize: 12, color: colors.warning, marginTop: 6 }}>
                      Deadline: {selectedNode.deadline}
                    </Text>
                  ) : null}

                  {/* Status Selector */}
                  <View style={[styles.statusSection, { marginTop: 16 }]}>
                    <Text style={[styles.subLabel, { color: colors.textMuted }]}>Progress State</Text>
                    <View style={[styles.statusRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                      {(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const).map((status) => (
                        <TouchableOpacity
                          key={status}
                          style={[
                            styles.statusSelectBtn,
                            selectedNode.status === status && { backgroundColor: colors.surface },
                            selectedNode.status === status && status === 'COMPLETED' && { backgroundColor: colors.success + '20' },
                            selectedNode.status === status && status === 'IN_PROGRESS' && { backgroundColor: colors.primaryLight },
                          ]}
                          onPress={() => handleUpdateNodeStatus(status)}
                        >
                          <Text style={[
                            styles.statusSelectBtnText,
                            { color: colors.textMuted },
                            selectedNode.status === status && { color: colors.text }
                          ]}>
                            {status === 'NOT_STARTED' ? 'Todo' : status === 'IN_PROGRESS' ? 'Doing' : 'Done'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* Nested Sub-Roadmap */}
                  <View style={{ marginTop: 16 }}>
                    <Text style={[styles.subLabel, { color: colors.textMuted, marginBottom: 8 }]}>Nested Sub-Roadmap</Text>
                    {(() => {
                      const subRoadmap = roadmaps.find((r: any) => r.parentRoadmapNodeId === selectedNode.id);
                      if (subRoadmap) {
                        return (
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: colors.primaryLight,
                              borderColor: colors.primary,
                              borderWidth: 1,
                              borderRadius: 8,
                              paddingVertical: 10,
                              gap: 8
                            }}
                            onPress={() => {
                              setInspectorVisible(false);
                              setSelectedRoadmapId(subRoadmap.id);
                            }}
                          >
                            <Text style={{ color: colors.primary, fontWeight: 'bold', fontSize: 13.5 }}>
                              Open Sub-Roadmap
                            </Text>
                          </TouchableOpacity>
                        );
                      } else {
                        return (
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: colors.bg,
                              borderColor: colors.surfaceBorder,
                              borderWidth: 1,
                              borderStyle: 'dashed',
                              borderRadius: 8,
                              paddingVertical: 10,
                              gap: 8
                            }}
                            onPress={() => {
                              const subId = 'rm_' + Math.random().toString(36).substr(2, 9);
                              saveRoadmap({
                                id: subId,
                                goalId: goal.id,
                                parentRoadmapNodeId: selectedNode.id,
                                title: `${selectedNode.title} Sub-Roadmap`,
                                description: `Milestones for step: ${selectedNode.title}`,
                                isTemplate: false,
                                  isPublic: false
                              }, []);
                              setInspectorVisible(false);
                              setSelectedRoadmapId(subId);
                            }}
                          >
                            <Text style={{ color: colors.textMuted, fontWeight: '500', fontSize: 13.5 }}>
                              Create Sub-Roadmap
                            </Text>
                          </TouchableOpacity>
                        );
                      }
                    })()}
                  </View>

                  {/* Linked Tasks */}
                  <View style={[styles.taskSection, { marginTop: 16 }]}>
                    <View style={styles.sectionHeader}>
                      <Text style={[styles.subLabel, { color: colors.textMuted }]}>Linked Tasks ({nodeTasks.length})</Text>
                      <TouchableOpacity onPress={() => setTaskModalVisible(true)}>
                        <Text style={[styles.addLink, { color: colors.primary }]}>+ Add Task</Text>
                      </TouchableOpacity>
                    </View>
                    {nodeTasks.length === 0 ? (
                      <Text style={[styles.emptyTextTiny, { color: colors.textMuted }]}>No tasks linked to this step.</Text>
                    ) : (
                      nodeTasks.map((t: Task) => (
                        <View key={t.id} style={[styles.checkItemRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                          <TouchableOpacity
                            style={styles.checkboxTiny}
                            onPress={() => saveTask({
                              ...t,
                              status: t.status === 'DONE' ? 'TODO' : 'DONE',
                              updatedAt: new Date().toISOString()
                            })}
                          >
                            <View style={[
                              t.status === 'DONE' ? styles.checkboxTinyChecked : styles.checkboxTinyUnchecked,
                              t.status === 'DONE' && { backgroundColor: colors.success }
                            ]} />
                          </TouchableOpacity>
                          <Text style={[styles.checkItemText, { color: colors.text }, t.status === 'DONE' && styles.lineThrough]}>{t.title}</Text>
                        </View>
                      ))
                    )}
                  </View>

                  {/* Linked Notes */}
                  <View style={[styles.noteSection, { marginTop: 16 }]}>
                    <View style={styles.sectionHeader}>
                      <Text style={[styles.subLabel, { color: colors.textMuted }]}>Linked Notes ({nodeNotes.length})</Text>
                      <TouchableOpacity onPress={() => setNoteModalVisible(true)}>
                        <Text style={[styles.addLink, { color: colors.primary }]}>+ Add Note</Text>
                      </TouchableOpacity>
                    </View>
                    {nodeNotes.length === 0 ? (
                      <Text style={[styles.emptyTextTiny, { color: colors.textMuted }]}>No notes linked to this step.</Text>
                    ) : (
                      nodeNotes.map((n: Note) => (
                        <TouchableOpacity
                          key={n.id}
                          style={[styles.noteItemCard, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}
                          onPress={() => {
                            setInspectorVisible(false);
                            navigation.navigate('NoteEditor', { noteId: n.id });
                          }}
                        >
                          <Text style={[styles.noteItemTitle, { color: colors.text }]}>{n.title}</Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                </ScrollView>

                <TouchableOpacity
                  style={{
                    backgroundColor: colors.danger + '15',
                    paddingVertical: 12,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 10,
                    width: '100%'
                  }}
                  onPress={() => {
                    setInspectorVisible(false);
                    handleDeleteStep();
                  }}
                >
                  <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13.5 }}>
                    Delete Step
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Modal>
      </ScrollView>

      {/* CREATE BLANK ROADMAP MODAL */}
      <Modal visible={createRoadmapVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Create Blank Roadmap</Text>
            
            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Title</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={newRoadmapTitle}
                onChangeText={setNewRoadmapTitle}
                placeholder="e.g. Master React Native"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={newRoadmapDesc}
                onChangeText={setNewRoadmapDesc}
                placeholder="e.g. Learning goals and stages"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCreateRoadmapVisible(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleCreateBlankRoadmap}>
                <Text style={styles.saveBtnText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* IMPORT ROADMAP MODAL */}
      <Modal visible={importModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, width: '90%', maxHeight: '70%' }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Import Roadmap Template</Text>
            
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              {MARKETPLACE_TEMPLATES.map((tpl) => (
                <View
                  key={tpl.id}
                  style={[styles.templateImportCard, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>{tpl.title}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{tpl.description}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: colors.accent, paddingVertical: 6, paddingHorizontal: 10 }]}
                    onPress={() => handleImportTemplate(tpl)}
                  >
                    <Text style={{ fontSize: 11, color: '#ffffff', fontWeight: 'bold' }}>Import</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity style={[styles.cancelBtn, { alignSelf: 'flex-end', marginTop: 10 }]} onPress={() => setImportModalVisible(false)}>
              <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ADD STEP MODAL */}
      <Modal visible={stepModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add Roadmap Step</Text>
            
            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Title</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={stepTitle}
                onChangeText={setStepTitle}
                placeholder="e.g. Master Flexbox layouts"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={stepDesc}
                onChangeText={setStepDesc}
                placeholder="Details of what to learn"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Resource Links (Optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={stepResources}
                onChangeText={setStepResources}
                placeholder="e.g. https://layout.guide"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setStepModalVisible(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleAddStep}>
                <Text style={styles.saveBtnText}>Add Step</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* EDIT STEP DETAILS MODAL */}
      <Modal visible={editStepVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={[styles.modalScrollContentBox, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]} contentContainerStyle={styles.modalScrollContent}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Step Specifications</Text>
            
            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Title</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={editStepTitle}
                onChangeText={setEditStepTitle}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text, height: 60 }]}
                multiline
                value={editStepDesc}
                onChangeText={setEditStepDesc}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Links / Resources</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={editStepResources}
                onChangeText={setEditStepResources}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Target Deadline (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={editStepDeadline}
                onChangeText={setEditStepDeadline}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Progress State</Text>
              <View style={[styles.statusRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                {(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const).map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={[
                      styles.statusSelectBtn,
                      editStepStatus === status && { backgroundColor: colors.surface },
                      editStepStatus === status && status === 'COMPLETED' && { backgroundColor: colors.success + '20' },
                      editStepStatus === status && status === 'IN_PROGRESS' && { backgroundColor: colors.primaryLight },
                    ]}
                    onPress={() => setEditStepStatus(status)}
                  >
                    <Text style={[
                      styles.statusSelectBtnText, 
                      { color: colors.textMuted },
                      editStepStatus === status && { color: colors.text }
                    ]}>
                      {status === 'NOT_STARTED' ? 'Todo' : status === 'IN_PROGRESS' ? 'Doing' : 'Done'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={[styles.modalActions, { marginTop: 10, justifyContent: 'space-between' }]}>
              <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.danger + '15', borderRadius: 8 }]} onPress={handleDeleteStep}>
                <Text style={{ color: colors.danger, fontSize: 13, fontWeight: 'bold' }}>Delete Step</Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditStepVisible(false)}>
                  <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSaveStepEdit}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* TASK MODAL */}
      <Modal visible={taskModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add Task to Step</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="Enter task name..."
              placeholderTextColor={colors.textMuted}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setTaskTitle(''); setTaskModalVisible(false); }}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleAddNodeTask}>
                <Text style={styles.saveBtnText}>Add Task</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* NOTE MODAL */}
      <Modal visible={noteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add Note to Step</Text>
            <View style={{ gap: 12 }}>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={noteTitle}
                onChangeText={setNoteTitle}
                placeholder="Note title..."
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text, height: 60 }]}
                multiline
                value={noteContent}
                onChangeText={setNoteContent}
                placeholder="Note details..."
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setNoteTitle(''); setNoteContent(''); setNoteModalVisible(false); }}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleAddNodeNote}>
                <Text style={styles.saveBtnText}>Add Note</Text>
              </TouchableOpacity>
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
    alignItems: 'center',
    padding: 16,
    paddingTop: 48,
    borderBottomWidth: 1,
  },
  backBtn: {
    paddingVertical: 6,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    maxWidth: 200,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: {
    fontSize: 16,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  goalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  tag: {
    fontSize: 9,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 8,
    textTransform: 'uppercase',
    alignSelf: 'flex-start',
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  goalDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  roadmapSelectRow: {
    flexDirection: 'column',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  roadmapTabs: {
    gap: 8,
  },
  roadmapTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  roadmapTabText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  timelineCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timelineContainer: {
    flexDirection: 'row',
    position: 'relative',
  },
  svgLineContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 20,
    alignItems: 'center',
  },
  nodesList: {
    flex: 1,
    gap: 16,
  },
  nodeItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 30,
    height: 44,
  },
  markerContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markerCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderNumber: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  nodeItemDetails: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  nodeTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  lineThrough: {
    textDecorationLine: 'line-through',
  },
  nodeStatusText: {
    fontSize: 8.5,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  detailWorkspace: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },
  inspectorSheetContent: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 20,
    maxHeight: '80%',
    width: '100%',
  },
  inspectorSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
    marginBottom: 8,
  },
  inspectorSheetLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  inspectorSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
    marginRight: 12,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  detailWorkspaceHeader: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  detailDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  detailResources: {
    fontSize: 12,
    fontWeight: '500',
  },
  subLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusSection: {
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 4,
    gap: 4,
  },
  statusSelectBtn: {
    flex: 1,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
  },
  statusSelectBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  taskSection: {
    gap: 8,
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  addLink: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  checkItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
    gap: 10,
  },
  checkboxTiny: {
    padding: 2,
  },
  checkboxTinyUnchecked: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: '#64748b',
  },
  checkboxTinyChecked: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  checkItemText: {
    fontSize: 12.5,
    flex: 1,
  },
  noteSection: {
    gap: 8,
    marginTop: 6,
  },
  noteItemCard: {
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
  },
  noteItemTitle: {
    fontSize: 12.5,
  },
  emptyContainer: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  emptyTextTiny: {
    fontSize: 11.5,
    textAlign: 'center',
    paddingVertical: 6,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 22, 0.75)',
  },
  modalContent: {
    width: '85%',
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  modalScrollContentBox: {
    width: '85%',
    maxHeight: '80%',
    borderWidth: 1,
    borderRadius: 16,
  },
  modalScrollContent: {
    padding: 20,
    gap: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  formGroup: {
    gap: 4,
  },
  input: {
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  saveBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  templateImportCard: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
});
