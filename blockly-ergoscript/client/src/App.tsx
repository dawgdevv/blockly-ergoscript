import { useState, useCallback } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import {
  Layout,
  Toolbar,
  BlocklyEditor,
  CodePreview,
  AgentChat,
} from "@/components";
import { useWorkspaceStore } from "@/store";

function App() {
  const {
    workspace,
    addAgentMessage,
    setSimulationStatus,
    setSimulationResult,
  } = useWorkspaceStore();
  const [showImportModal, setShowImportModal] = useState(false);
  const [importXml, setImportXml] = useState("");

  const handleClear = useCallback(() => {
    if (workspace && confirm("Are you sure you want to clear the workspace?")) {
      workspace.clear();
    }
  }, [workspace]);

  const handleExport = useCallback(() => {
    if (!workspace) return;

    // Export workspace as XML
    const xml = window.Blockly?.Xml.workspaceToDom(workspace);
    if (xml) {
      const xmlText = window.Blockly?.Xml.domToText(xml) || "";

      // Create download
      const blob = new Blob([xmlText], { type: "text/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ergoscript-blocks.xml";
      a.click();
      URL.revokeObjectURL(url);
    }
  }, [workspace]);

  const handleImport = useCallback(() => {
    setShowImportModal(true);
  }, []);

  const handleImportSubmit = useCallback(() => {
    if (!workspace || !importXml.trim()) return;

    try {
      workspace.clear();
      const xml = window.Blockly?.utils.xml.textToDom(importXml);
      if (xml) {
        window.Blockly?.Xml.domToWorkspace(xml, workspace);
      }
      setShowImportModal(false);
      setImportXml("");
    } catch (err) {
      alert("Invalid XML format");
    }
  }, [workspace, importXml]);

  const handleSimulate = useCallback(() => {
    setSimulationStatus("running");
    addAgentMessage({
      sender: "Builder",
      message: "Compiling your visual blocks into ErgoScript...",
      type: "info",
    });

    // Mock simulation delay
    setTimeout(() => {
      const success = Math.random() > 0.3; // 70% success chance for demo

      if (success) {
        setSimulationStatus("success");
        setSimulationResult("Transaction valid! Output box created.");
        addAgentMessage({
          sender: "Tutor",
          message:
            "Great job! Your logic holds up. The contract allows spending under these conditions.",
          type: "success",
        });
      } else {
        setSimulationStatus("failure");
        setSimulationResult("Execution failed: Script returned false.");
        addAgentMessage({
          sender: "Tutor",
          message:
            "Oops! It looks like the conditions weren't met. Check if your 'Public Key' matches the signer.",
          type: "error",
        });
      }
    }, 1500);
  }, [addAgentMessage, setSimulationStatus, setSimulationResult]);

  const handleDeploy = useCallback(() => {
    const { generatedCode } = useWorkspaceStore.getState();

    if (!generatedCode || generatedCode.trim() === "") {
      addAgentMessage({
        sender: "Builder",
        message:
          "No code to deploy! Create some blocks first, then try deploying.",
        type: "error",
      });
      return;
    }

    // Show deployment modal with testnet info
    addAgentMessage({
      sender: "Builder",
      message: "🚀 Preparing contract for testnet deployment...",
      type: "info",
    });

    // Open Fleet wallet connection or show instructions
    const deployInfo = `
**To deploy your contract on Ergo Testnet:**

1. **Install Fleet Wallet** (browser extension)
2. **Switch to Testnet** in wallet settings
3. **Get testnet ERG** from: https://testnet.ergofaucet.org/
4. **Copy your contract address** and send ERG to it

**Your ErgoScript:**
\`\`\`scala
${generatedCode}
\`\`\`

**Testnet Explorer:** https://testnet.ergoplatform.com/
    `.trim();

    addAgentMessage({
      sender: "Builder",
      message: deployInfo,
      type: "success",
    });
  }, [addAgentMessage]);

  return (
    <Layout
      header={
        <Toolbar
          onClear={handleClear}
          onExport={handleExport}
          onImport={handleImport}
          onSimulate={handleSimulate}
          onDeploy={handleDeploy}
        />
      }
      sidebar={
        <div className="h-full border-l border-ergo-light bg-ergo-secondary flex flex-col">
          <AgentChat />
        </div>
      }
      footer={
        <div className="h-8 bg-ergo-secondary border-t border-ergo-light flex items-center justify-end px-4 gap-4 text-xs text-gray-400 select-none">
          <button
            className="hover:text-white flex items-center gap-1"
            title="Copy Code"
          >
            <span>📋</span>
          </button>
          <div className="flex items-center gap-1 border border-gray-600 rounded px-2 py-0.5 cursor-pointer hover:bg-[#2d2d2d]">
            <span>v1</span>
            <span className="text-[10px]">▲</span>
          </div>
          <div className="flex items-center gap-1 border border-gray-600 rounded px-2 py-0.5 cursor-pointer hover:bg-[#2d2d2d]">
            <span>Mainnet</span>
            <span className="text-[10px]">▲</span>
          </div>
        </div>
      }
    >
      <PanelGroup direction="vertical">
        {/* Blockly Editor Panel */}
        <Panel defaultSize={70} minSize={30} id="editor">
          <div className="h-full w-full relative min-h-0">
            <BlocklyEditor className="absolute inset-0" />
          </div>
        </Panel>

        <PanelResizeHandle className="h-1 bg-[#333] hover:bg-ergo-primary transition-colors cursor-row-resize active:bg-ergo-primary" />

        {/* Code Preview Panel */}
        <Panel defaultSize={30} minSize={10} id="preview">
          <div className="h-full bg-ergo-secondary border-t border-ergo-light flex flex-col shrink-0">
            <CodePreview className="h-full !bg-transparent !rounded-none" />
          </div>
        </Panel>
      </PanelGroup>

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-ergo-secondary rounded-lg p-6 w-full max-w-lg mx-4">
            <h2 className="text-white font-bold text-lg mb-4">Import Blocks</h2>
            <textarea
              value={importXml}
              onChange={(e) => setImportXml(e.target.value)}
              placeholder="Paste your exported XML here..."
              className="w-full h-48 p-3 bg-ergo-dark text-gray-200 rounded-lg 
                         border border-ergo-light font-mono text-sm resize-none
                         focus:outline-none focus:border-ergo-accent"
            />
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportXml("");
                }}
                className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleImportSubmit}
                className="px-4 py-2 bg-ergo-primary text-white rounded-lg 
                           hover:bg-ergo-accent transition-colors"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

// Extend window for Blockly access
declare global {
  interface Window {
    Blockly?: typeof import("blockly");
  }
}

export default App;
