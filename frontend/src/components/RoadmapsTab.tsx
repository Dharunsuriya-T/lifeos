import { useState, useEffect } from "react";
import type { Roadmap, RoadmapNode, Goal, Task, Note, Habit } from "../types/lifeOs";
import { GoalWorkspace } from "./GoalWorkspace";
import { calculateRoadmapProgress } from "../utils/calculators";

interface Props {
  roadmaps: Roadmap[];
  roadmapNodes: RoadmapNode[];
  goals: Goal[];
  tasks: Task[];
  notes: Note[];
  habits: Habit[];
  saveRoadmap: (roadmap: Roadmap, nodes: RoadmapNode[]) => void;
  deleteRoadmap: (
    type: "goals" | "roadmaps" | "tasks" | "projects" | "learningItems" | "notes" | "journals" | "habits",
    id: string
  ) => void;
  saveTask: (task: Task) => void;
  saveNote: (note: Note) => void;
  saveHabit: (habit: Habit) => void;
  saveGoal: (goal: Goal) => void;
}

import { ROADMAP_SH_TEMPLATES } from "../data/roadmapsData";

type MarketplaceTemplate = (typeof ROADMAP_SH_TEMPLATES)[number] & { isStatic: true };
type CommunityRoadmapItem = {
  id: string;
  title: string;
  description?: string;
  isStatic: false;
  stepCount: number;
};
type MarketplaceItem = MarketplaceTemplate | CommunityRoadmapItem;

// Marketplace official templates (Sourced from roadmap.sh reference structures)
export const MARKETPLACE_TEMPLATES = ROADMAP_SH_TEMPLATES;

export function RoadmapsTab({
  roadmaps,
  roadmapNodes,
  goals,
  tasks,
  notes,
  habits,
  saveRoadmap,
  deleteRoadmap,
  saveTask,
  saveNote,
  saveHabit,
  saveGoal,
}: Props) {
  const [activeSubTab, setActiveSubTab] = useState<"personal" | "marketplace">("personal");
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);

  // Import states
  const [importingTemplate, setImportingTemplate] = useState<MarketplaceItem | null>(null);
  const [importGoalId, setImportGoalId] = useState("");
  const [newGoalName, setNewGoalName] = useState("");

  useEffect(() => {
    if (!importingTemplate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImportingTemplate(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importingTemplate]);

  const handleTogglePublish = (roadmap: Roadmap) => {
    const updated: Roadmap = {
      ...roadmap,
      isPublic: !roadmap.isPublic,
      updatedAt: new Date().toISOString(),
    };
    const nodes = roadmapNodes.filter((n) => n.roadmapId === roadmap.id);
    saveRoadmap(updated, nodes);
  };

  const handleStartImport = (template: MarketplaceItem) => {
    setImportingTemplate(template);
    setImportGoalId("");
    setNewGoalName(template.title);
  };

  const handleConfirmImport = () => {
    if (!importingTemplate) return;

    let targetGoalId = importGoalId;
    if (!targetGoalId) {
      // Create a new goal first
      const newGoalId = crypto.randomUUID();
      const newGoal: Goal = {
        id: newGoalId,
        title: newGoalName.trim() || importingTemplate.title,
        description: `[Structure: ROADMAP] ${importingTemplate.description || ""}`,
        priority: "MEDIUM",
        status: "NOT_STARTED",
        progressPercentage: 0,
        lifeArea: "General",
        motivation: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveGoal(newGoal);
      targetGoalId = newGoalId;
    }

    const newRoadmapId = crypto.randomUUID();
    const roadmapData: Roadmap = {
      id: newRoadmapId,
      title: importingTemplate.title,
      description: importingTemplate.description || "",
      goalId: targetGoalId,
      isTemplate: false,
      isPublic: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const nodeDataList: RoadmapNode[] = importingTemplate.isStatic
      ? importingTemplate.nodes.map((n, idx: number) => ({
          id: crypto.randomUUID(),
          roadmapId: newRoadmapId,
          title: n.title,
          description: n.description || "",
          resources: n.resources || "",
          status: "NOT_STARTED" as const,
          orderIndex: idx,
          progress: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }))
      : (() => {
          const templateNodes = roadmapNodes
            .filter((n) => n.roadmapId === importingTemplate.id)
            .sort((a, b) => a.orderIndex - b.orderIndex);

          const idMap = new Map<string, string>();
          templateNodes.forEach((n) => {
            idMap.set(n.id, crypto.randomUUID());
          });

          return templateNodes.map((n, idx) => ({
            id: idMap.get(n.id)!,
            roadmapId: newRoadmapId,
            parentNodeId: n.parentNodeId ? idMap.get(n.parentNodeId) : undefined,
            title: n.title,
            description: n.description || "",
            resources: n.resources || "",
            status: "NOT_STARTED" as const,
            orderIndex: idx,
            progress: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }));
        })();

    saveRoadmap(roadmapData, nodeDataList);
    setImportingTemplate(null);
    setExpandedGoalId(targetGoalId); // Launch Goal Workspace directly
  };

  const communityItems: MarketplaceItem[] = [
    ...MARKETPLACE_TEMPLATES.map((t) => ({ ...t, isStatic: true as const })),
    ...roadmaps
      .filter((r) => r.isPublic)
      .map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        isStatic: false as const,
        stepCount: roadmapNodes.filter((n) => n.roadmapId === r.id).length,
      })),
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div className="header-row">
        <div className="title-section">
          <h1>Roadmap System</h1>
          <p>Structured execution sequences to build skills and achieve transformation goals.</p>
        </div>
        <div className="action-row" style={{ display: "flex", gap: "12px" }}>
          <button
            className={`btn ${activeSubTab === "personal" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setActiveSubTab("personal")}
          >
            My Roadmaps
          </button>
          <button
            className={`btn ${activeSubTab === "marketplace" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setActiveSubTab("marketplace")}
          >
            Marketplace
          </button>
        </div>
      </div>

      {activeSubTab === "personal" ? (
        /* PERSONAL ROADMAPS VIEW */
        goals.length === 0 ? (
          <div className="card" style={{ padding: "80px 0", textAlign: "center", color: "var(--text-muted)" }}>
            <h3>No goals created yet</h3>
            <p style={{ margin: "8px 0 20px" }}>Create a goal first in the Goals tab to build or import a structured roadmap.</p>
          </div>
        ) : (
          <div className="grid-cols-2">
            {goals.map((goal) => {
              const goalRoadmap = roadmaps.find((r) => r.goalId === goal.id && !r.parentRoadmapNodeId);
              const goalRoadmaps = roadmaps.filter((r) => r.goalId === goal.id);
              const allTreeNodes = roadmapNodes.filter((n) => goalRoadmaps.some((r) => r.id === n.roadmapId));
              const totalSteps = allTreeNodes.length;
              const completedSteps = allTreeNodes.filter((n) => n.status === "COMPLETED").length;
              const progressPct = goalRoadmap ? calculateRoadmapProgress(goalRoadmap.id, roadmapNodes, tasks, roadmaps) : 0;

              return (
                <div key={goal.id} className="card" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <span className="tag" style={{ backgroundColor: "var(--accent-light)", color: "var(--accent)" }}>
                      {goal.lifeArea || "General"}
                    </span>
                    <h3 style={{ fontSize: "18px", marginTop: "8px", marginBottom: "6px" }}>{goal.title}</h3>
                    <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                      {goal.description
                        ? goal.description.replace(/\[Structure: (SIMPLE|CHECKLIST|HIERARCHICAL|ROADMAP)\]\s*/, "")
                        : "No description provided."}
                    </p>
                  </div>

                  {goalRoadmap ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "600" }}>
                          <span>Roadmap Progress ({completedSteps}/{totalSteps} steps)</span>
                          <span>{progressPct}%</span>
                        </div>
                        <div className="progress-bar-container" style={{ height: "6px" }}>
                          <div className="progress-bar" style={{ width: `${progressPct}%` }}></div>
                        </div>
                      </div>

                      <button
                        className="btn"
                        style={{
                          padding: "6px 12px",
                          fontSize: "12px",
                          alignSelf: "flex-start",
                          border: "1px solid var(--surface-border)",
                          backgroundColor: goalRoadmap.isPublic ? "rgba(239, 68, 68, 0.08)" : "rgba(16, 185, 129, 0.08)",
                          color: goalRoadmap.isPublic ? "var(--danger)" : "var(--success)",
                          cursor: "pointer",
                          borderRadius: "var(--border-radius-sm)",
                          fontWeight: "600",
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePublish(goalRoadmap);
                        }}
                      >
                        {goalRoadmap.isPublic ? "Unpublish from Community" : "Publish to Community"}
                      </button>
                    </div>
                  ) : (
                    <div style={{ padding: "12px", backgroundColor: "var(--primary-light)", borderRadius: "6px", fontSize: "12px", color: "var(--text-muted)", textAlign: "center" }}>
                      No roadmap created yet for this goal.
                    </div>
                  )}

                  <button
                    className="btn btn-primary"
                    style={{ width: "100%", padding: "10px", marginTop: "auto", fontSize: "13px" }}
                    onClick={() => setExpandedGoalId(goal.id)}
                  >
                    {goalRoadmap ? "Open Roadmap View" : "Initialize Roadmap"}
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* COMMUNITY ROADMAP MARKETPLACE VIEW */
        <div className="grid-cols-3">
          {communityItems.map((item) => (
            <div key={item.id} className="card" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <h3 style={{ fontSize: "18px", margin: 0 }}>{item.title}</h3>
                  <span className="tag" style={{ backgroundColor: item.isStatic ? "var(--primary-light)" : "var(--accent-light)", color: item.isStatic ? "var(--primary)" : "var(--accent)" }}>
                    {item.isStatic ? "Official" : "Community"}
                  </span>
                </div>
                <p style={{ fontSize: "13px", color: "var(--text-muted)", lineHeight: "140%" }}>
                  {item.description}
                </p>
              </div>

              <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                <span>Structured Steps: <strong>{item.isStatic ? item.nodes.length : item.stepCount} Key Steps</strong></span>
              </div>

              <div style={{ marginTop: "auto" }}>
                <button className="btn btn-primary" style={{ width: "100%" }} onClick={() => handleStartImport(item)}>
                  Import Path
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen Workspace Overlay */}
      {expandedGoalId && (() => {
        const activeGoal = goals.find((g) => g.id === expandedGoalId);
        if (!activeGoal) return null;
        return (
          <GoalWorkspace
            goal={activeGoal}
            onClose={() => setExpandedGoalId(null)}
            roadmaps={roadmaps}
            roadmapNodes={roadmapNodes}
            tasks={tasks}
            notes={notes}
            habits={habits}
            saveGoal={saveGoal}
            saveRoadmap={saveRoadmap}
            saveTask={saveTask}
            saveNote={saveNote}
            saveHabit={saveHabit}
            deleteEntity={deleteRoadmap}
          />
        );
      })()}

      {/* Import selection modal */}
      {importingTemplate && (
        <div className="modal-overlay" onClick={() => setImportingTemplate(null)}>
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label="Import Roadmap"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Import Roadmap</h2>
              <button
                type="button"
                className="btn btn-secondary"
                aria-label="Close"
                style={{ padding: "4px 8px" }}
                onClick={() => setImportingTemplate(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0 }}>
                You are importing <strong>{importingTemplate.title}</strong>. Select which transformation goal this roadmap supports:
              </p>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "13px", fontWeight: "600" }}>Associated Goal</label>
                <select className="select" value={importGoalId} onChange={(e) => setImportGoalId(e.target.value)}>
                  <option value="">-- Create New Goal --</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {!importGoalId && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "600" }}>New Goal Name</label>
                  <input
                    type="text"
                    className="input"
                    value={newGoalName}
                    onChange={(e) => setNewGoalName(e.target.value)}
                    placeholder="Enter goal name..."
                  />
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setImportingTemplate(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleConfirmImport}>
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
