import { useState, useCallback } from "react";
import { useWorkspaceStore } from "@/store";
import { ergoScriptParser } from "@/generators/ErgoScriptParser";
import { importCodeToBlocks } from "@/generators/BlockBuilder";

interface CodePreviewProps {
  className?: string;
}

export function CodePreview({ className = "" }: CodePreviewProps) {
  const { generatedCode, error, workspace } = useWorkspaceStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editedCode, setEditedCode] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);

  const handleEditClick = useCallback(() => {
    setEditedCode(generatedCode);
    setIsEditing(true);
    setParseError(null);
  }, [generatedCode]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    setEditedCode("");
    setParseError(null);
  }, []);

  const handleApplyCode = useCallback(() => {
    if (!workspace) {
      setParseError("Workspace not available");
      return;
    }

    try {
      const success = importCodeToBlocks(
        workspace,
        editedCode,
        ergoScriptParser
      );
      if (success) {
        setIsEditing(false);
        setEditedCode("");
        setParseError(null);
      } else {
        setParseError("Failed to parse code. Check syntax and try again.");
      }
    } catch (e) {
      setParseError(
        `Parse error: ${e instanceof Error ? e.message : "Unknown error"}`
      );
    }
  }, [workspace, editedCode]);

  const handleCodeChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setEditedCode(e.target.value);
      setParseError(null);
    },
    []
  );

  return (
    <div
      className={`code-preview bg-ergo-secondary text-gray-300 font-mono text-sm overflow-auto flex flex-col ${className}`}
    >
      {/* Header with controls */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-ergo-light bg-ergo-light shrink-0">
        <span className="text-xs text-gray-400 font-sans font-medium">
          ErgoScript Output
        </span>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleCancelEdit}
                className="text-xs px-2 py-1 text-gray-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyCode}
                className="text-xs px-2 py-1 bg-[#2da44e] hover:bg-[#2c974b] text-white rounded transition-colors"
              >
                Apply to Blocks
              </button>
            </>
          ) : (
            <button
              onClick={handleEditClick}
              className="text-xs px-2 py-1 text-gray-400 hover:text-white hover:bg-[#333] rounded transition-colors"
              title="Edit code and convert to blocks"
            >
              ✏️ Edit
            </button>
          )}
        </div>
      </div>

      {/* Error display */}
      {(error || parseError) && (
        <div className="px-3 py-2 bg-red-900/20 border-b border-red-900/50 text-red-300 text-xs">
          <span className="font-semibold">Error:</span> {error || parseError}
        </div>
      )}

      {/* Code content */}
      <div className="flex-1 overflow-auto p-2">
        {isEditing ? (
          <textarea
            value={editedCode}
            onChange={handleCodeChange}
            className="w-full h-full bg-ergo-secondary text-gray-300 font-mono text-sm resize-none outline-none border border-ergo-primary rounded p-2"
            spellCheck={false}
            placeholder="Paste or edit ErgoScript code here..."
          />
        ) : (
          <pre className="m-0">
            {generatedCode.split("\n").map((line, i) => (
              <div key={i} className="flex hover:bg-ergo-light">
                <span className="w-8 text-gray-600 text-right mr-4 select-none border-r border-gray-700 pr-2">
                  {i + 1}
                </span>
                <span className="flex-1 pl-1">{line}</span>
              </div>
            ))}
          </pre>
        )}
      </div>
    </div>
  );
}
