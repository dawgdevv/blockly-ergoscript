import { useEffect, useRef, useCallback } from "react";
import * as Blockly from "blockly";
import type { WorkspaceSvg } from "blockly";
import { ergoScriptGenerator } from "@/generators";
import { getBlockDefinitions, generateToolbox } from "@/blocks";
import { useWorkspaceStore } from "@/store";

// Define Dark Theme
const darkTheme = Blockly.Theme.defineTheme("ergo-dark", {
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: "#1e1e1e",
    toolboxBackgroundColour: "#252526",
    toolboxForegroundColour: "#ffffff",
    flyoutBackgroundColour: "#252526",
    flyoutForegroundColour: "#cccccc",
    flyoutOpacity: 1,
    scrollbarColour: "#424242",
    insertionMarkerColour: "#ffffff",
    insertionMarkerOpacity: 0.3,
    scrollbarOpacity: 0.4,
    cursorColour: "#d0d0d0",
  },
});

interface UseBlocklyOptions {
  toolbox?: Blockly.utils.toolbox.ToolboxDefinition;
  theme?: Blockly.Theme;
  readOnly?: boolean;
}

export function useBlockly(options: UseBlocklyOptions = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<WorkspaceSvg | null>(null);
  const { setWorkspace, setGeneratedCode, setError } = useWorkspaceStore();

  // Generate code from workspace
  const generateCode = useCallback(() => {
    if (!workspaceRef.current) return "";

    try {
      const code = ergoScriptGenerator.workspaceToCode(workspaceRef.current);
      setGeneratedCode(code);
      setError(null);
      return code;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to generate code";
      setError(errorMessage);
      return "";
    }
  }, [setGeneratedCode, setError]);

  // Initialize Blockly workspace
  useEffect(() => {
    if (!containerRef.current) return;

    // Register block definitions
    const blocks = getBlockDefinitions();
    Blockly.common.defineBlocks(
      Blockly.common.createBlockDefinitionsFromJsonArray(blocks)
    );

    // Create workspace
    const toolbox = options.toolbox || generateToolbox();

    const workspace = Blockly.inject(containerRef.current, {
      toolbox,
      theme: options.theme || darkTheme,
      readOnly: options.readOnly || false,
      grid: {
        spacing: 20,
        length: 3,
        colour: "#2d2d4a",
        snap: true,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 1.0,
        maxScale: 3,
        minScale: 0.3,
        scaleSpeed: 1.2,
      },
      trashcan: true,
      move: {
        scrollbars: true,
        drag: true,
        wheel: true,
      },
    });

    workspaceRef.current = workspace;
    setWorkspace(workspace);

    // Initial code generation
    generateCode();

    // Listen for workspace changes
    const changeListener = (event: Blockly.Events.Abstract) => {
      if (
        event.isUiEvent ||
        event.type === Blockly.Events.FINISHED_LOADING ||
        workspace.isDragging()
      ) {
        return;
      }
      generateCode();
    };

    workspace.addChangeListener(changeListener);

    // Resize handler
    const resizeObserver = new ResizeObserver(() => {
      Blockly.svgResize(workspace);
    });
    resizeObserver.observe(containerRef.current);

    // Cleanup
    return () => {
      resizeObserver.disconnect();
      workspace.removeChangeListener(changeListener);
      workspace.dispose();
      workspaceRef.current = null;
      setWorkspace(null);
    };
  }, [
    options.toolbox,
    options.theme,
    options.readOnly,
    generateCode,
    setWorkspace,
  ]);

  // Clear workspace
  const clearWorkspace = useCallback(() => {
    if (workspaceRef.current) {
      workspaceRef.current.clear();
      generateCode();
    }
  }, [generateCode]);

  // Export workspace as XML
  const exportWorkspace = useCallback(() => {
    if (!workspaceRef.current) return "";
    const xml = Blockly.Xml.workspaceToDom(workspaceRef.current);
    return Blockly.Xml.domToText(xml);
  }, []);

  // Import workspace from XML
  const importWorkspace = useCallback(
    (xmlText: string) => {
      if (!workspaceRef.current) return;
      try {
        workspaceRef.current.clear();
        const xml = Blockly.utils.xml.textToDom(xmlText);
        Blockly.Xml.domToWorkspace(xml, workspaceRef.current);
        generateCode();
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to import workspace";
        setError(errorMessage);
      }
    },
    [generateCode, setError]
  );

  return {
    containerRef,
    workspace: workspaceRef.current,
    generateCode,
    clearWorkspace,
    exportWorkspace,
    importWorkspace,
  };
}
