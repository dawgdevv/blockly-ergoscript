import { create } from "zustand";
import type { WorkspaceSvg } from "blockly";

interface WorkspaceState {
  workspace: WorkspaceSvg | null;
  generatedCode: string;
  isLoading: boolean;
  error: string | null;

  // Simulation State
  simulationStatus: "idle" | "running" | "success" | "failure";
  simulationResult: string | null;

  // Agent State
  agentMessages: {
    sender: "Builder" | "Tutor";
    message: string;
    type: "info" | "success" | "error";
  }[];

  // Actions
  setWorkspace: (workspace: WorkspaceSvg | null) => void;
  setGeneratedCode: (code: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearWorkspace: () => void;

  // Simulation Actions
  setSimulationStatus: (status: WorkspaceState["simulationStatus"]) => void;
  setSimulationResult: (result: string | null) => void;

  // Agent Actions
  addAgentMessage: (message: WorkspaceState["agentMessages"][0]) => void;
  clearAgentMessages: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  workspace: null,
  generatedCode: "{\n  // Add blocks to generate ErgoScript\n}",
  isLoading: false,
  error: null,

  simulationStatus: "idle",
  simulationResult: null,
  agentMessages: [],

  setWorkspace: (workspace) => set({ workspace }),
  setGeneratedCode: (code) => set({ generatedCode: code }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clearWorkspace: () =>
    set({
      workspace: null,
      generatedCode: "{\n  // Add blocks to generate ErgoScript\n}",
      error: null,
    }),

  setSimulationStatus: (status) => set({ simulationStatus: status }),
  setSimulationResult: (result) => set({ simulationResult: result }),

  addAgentMessage: (message) =>
    set((state) => ({ agentMessages: [...state.agentMessages, message] })),
  clearAgentMessages: () => set({ agentMessages: [] }),
}));
