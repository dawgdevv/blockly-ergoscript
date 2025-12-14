import { useState, useRef, useEffect } from "react";
import { useWorkspaceStore } from "@/store";
import { ergoScriptParser } from "@/generators/ErgoScriptParser";
import { importCodeToBlocks } from "@/generators/BlockBuilder";

type AgentMode = "builder" | "tutor";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  sources?: string[];
  confidence?: number;
}

const API_BASE = "http://localhost:8000/api/v1";

export function AgentChat() {
  const [mode, setMode] = useState<AgentMode>("tutor");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { generatedCode, addAgentMessage, workspace } = useWorkspaceStore();

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Welcome message based on mode
  useEffect(() => {
    const welcomeMessage: ChatMessage = {
      id: `welcome-${mode}`,
      role: "assistant",
      content:
        mode === "builder"
          ? "👋 I'm the **Builder Agent**! I can help you generate ErgoScript code. Describe what you want to build, and I'll create the code for you.\n\nTry: *\"Create a 2-of-3 multisig contract\"*"
          : '👋 I\'m the **Tutor Agent**! I can explain ErgoScript concepts, help you understand errors, and guide your learning.\n\nTry: *"What is sigmaProp?"* or *"Explain my current code"*',
      timestamp: new Date(),
    };
    setMessages([welcomeMessage]);
  }, [mode]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      let response;
      let data;

      if (mode === "tutor") {
        // Check if user wants to explain current code
        const wantsCodeExplanation =
          input.toLowerCase().includes("explain") &&
          (input.toLowerCase().includes("code") ||
            input.toLowerCase().includes("my"));

        if (wantsCodeExplanation && generatedCode) {
          response = await fetch(`${API_BASE}/agents/tutor/explain-code`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: generatedCode }),
          });
        } else {
          response = await fetch(`${API_BASE}/agents/tutor/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              query: input.trim(),
              script: generatedCode || undefined,
            }),
          });
        }

        data = await response.json();

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content:
            data.explanation ||
            data.answer ||
            "I couldn't generate a response.",
          timestamp: new Date(),
          sources: data.sources,
          confidence: data.confidence,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Also add to global agent messages
        addAgentMessage({
          sender: "Tutor",
          message: data.explanation?.slice(0, 200) || "Response generated",
          type: "info",
        });
      } else {
        // Builder mode
        response = await fetch(`${API_BASE}/agents/builder/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: input.trim(),
            difficulty: "intermediate",
          }),
        });

        data = await response.json();

        let content = "";
        if (data.code) {
          content += `**Generated ErgoScript:**\n\`\`\`scala\n${data.code}\n\`\`\`\n\n`;
        }
        if (data.explanation) {
          content += data.explanation;
        }
        if (data.warnings?.length > 0) {
          content += `\n\n⚠️ **Warnings:**\n${data.warnings
            .map((w: string) => `- ${w}`)
            .join("\n")}`;
        }

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: content || "I couldn't generate code for that request.",
          timestamp: new Date(),
          sources: data.sources,
          confidence: data.confidence,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Add to global agent messages
        addAgentMessage({
          sender: "Builder",
          message: data.code
            ? "Code generated successfully"
            : "Failed to generate code",
          type: data.code ? "success" : "error",
        });
      }
    } catch (error) {
      console.error("Agent error:", error);
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: "assistant",
        content:
          "❌ Sorry, I couldn't connect to the server. Make sure the backend is running on port 8000.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyCode = (code: string) => {
    if (!workspace) {
      addAgentMessage({
        sender: "Builder",
        message: "Workspace not available",
        type: "error",
      });
      return;
    }

    try {
      const success = importCodeToBlocks(workspace, code, ergoScriptParser);
      if (success) {
        addAgentMessage({
          sender: "Builder",
          message: "Code applied to workspace successfully",
          type: "success",
        });
      } else {
        addAgentMessage({
          sender: "Builder",
          message: "Failed to parse code into blocks",
          type: "error",
        });
      }
    } catch (e) {
      addAgentMessage({
        sender: "Builder",
        message: `Error applying code: ${
          e instanceof Error ? e.message : "Unknown error"
        }`,
        type: "error",
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="h-full flex flex-col bg-ergo-secondary rounded-lg overflow-hidden">
      {/* Mode Toggle Header */}
      <div className="p-3 border-b border-ergo-light bg-ergo-light">
        <div className="flex gap-2">
          <button
            onClick={() => setMode("tutor")}
            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              mode === "tutor"
                ? "bg-green-600 text-white"
                : "bg-ergo-dark text-gray-400 hover:bg-ergo-secondary"
            }`}
          >
            <span>🎓</span> Tutor
          </button>
          <button
            onClick={() => setMode("builder")}
            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              mode === "builder"
                ? "bg-blue-600 text-white"
                : "bg-ergo-dark text-gray-400 hover:bg-ergo-secondary"
            }`}
          >
            <span>🛠️</span> Builder
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2 text-center">
          {mode === "tutor"
            ? "Ask questions & learn ErgoScript"
            : "Describe what to build & get code"}
        </p>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-lg p-3 ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-ergo-light border border-ergo-light text-gray-200"
              }`}
            >
              {/* Message content with basic markdown */}
              <div className="text-sm whitespace-pre-wrap">
                {msg.content.split("```").map((part, i) =>
                  i % 2 === 1 ? (
                    <div key={i} className="relative group">
                      <pre className="bg-ergo-dark p-2 rounded my-2 overflow-x-auto text-xs">
                        <code>{part.replace(/^scala\n?/, "")}</code>
                      </pre>
                      <button
                        onClick={() =>
                          handleApplyCode(part.replace(/^scala\n?/, ""))
                        }
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-ergo-primary text-white text-xs px-2 py-1 rounded shadow-lg hover:bg-ergo-accent"
                        title="Apply to Workspace"
                      >
                        Apply
                      </button>
                    </div>
                  ) : (
                    <span key={i}>
                      {part
                        .split("**")
                        .map((text, j) =>
                          j % 2 === 1 ? (
                            <strong key={j}>{text}</strong>
                          ) : (
                            <span key={j}>
                              {text
                                .split("*")
                                .map((t, k) =>
                                  k % 2 === 1 ? <em key={k}>{t}</em> : t
                                )}
                            </span>
                          )
                        )}
                    </span>
                  )
                )}
              </div>

              {/* Sources & confidence */}
              {msg.role === "assistant" &&
                msg.sources &&
                msg.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-ergo-light text-xs text-gray-400">
                    <span>
                      📚 Sources: {msg.sources.slice(0, 3).join(", ")}
                    </span>
                    {msg.confidence !== undefined && (
                      <span className="ml-2">
                        | Confidence: {(msg.confidence * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                )}
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-ergo-light border border-ergo-light rounded-lg p-3 text-gray-400">
              <div className="flex items-center gap-2">
                <div className="animate-pulse">●</div>
                <div className="animate-pulse animation-delay-200">●</div>
                <div className="animate-pulse animation-delay-400">●</div>
                <span className="text-sm ml-2">
                  {mode === "builder" ? "Generating code..." : "Thinking..."}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-3 border-t border-ergo-light bg-ergo-light">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              mode === "tutor"
                ? "Ask about ErgoScript..."
                : "Describe what to build..."
            }
            className="flex-1 bg-ergo-dark border border-ergo-light rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 resize-none focus:outline-none focus:border-ergo-primary"
            rows={2}
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={isLoading || !input.trim()}
            className={`px-4 rounded-lg font-medium transition-all ${
              isLoading || !input.trim()
                ? "bg-ergo-dark text-gray-500 cursor-not-allowed"
                : mode === "builder"
                ? "bg-blue-600 hover:bg-blue-700 text-white"
                : "bg-green-600 hover:bg-green-700 text-white"
            }`}
          >
            {isLoading ? "..." : "Send"}
          </button>
        </div>

        {/* Quick actions */}
        <div className="flex gap-2 mt-2 flex-wrap">
          {mode === "tutor" ? (
            <>
              <QuickAction
                label="What is sigmaProp?"
                onClick={() => setInput("What is sigmaProp in ErgoScript?")}
              />
              <QuickAction
                label="Explain my code"
                onClick={() => setInput("Explain my current code")}
              />
              <QuickAction
                label="How do timelocks work?"
                onClick={() => setInput("How do timelocks work in ErgoScript?")}
              />
            </>
          ) : (
            <>
              <QuickAction
                label="2-of-3 multisig"
                onClick={() => setInput("Create a 2-of-3 multisig contract")}
              />
              <QuickAction
                label="Time-locked box"
                onClick={() =>
                  setInput(
                    "Create a time-locked contract that unlocks after block 500000"
                  )
                }
              />
              <QuickAction
                label="Token transfer"
                onClick={() =>
                  setInput("Create a simple token transfer contract")
                }
              />
            </>
          )}
        </div>

        {/* Prebuilt Examples - for rapid testing */}
        <div className="mt-3 pt-2 border-t border-ergo-dark">
          <p className="text-xs text-gray-500 mb-2">📦 Quick Apply Examples:</p>
          <div className="flex gap-2 flex-wrap">
            <PrebuiltExample
              label="Simple PK"
              code={'sigmaProp(PK("9hPM7eY1"))'}
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="AND Logic"
              code={'sigmaProp(PK("key1") && PK("key2"))'}
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="OR Logic"
              code={'sigmaProp(PK("alice") || PK("bob"))'}
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="Height Check"
              code="sigmaProp(HEIGHT > 500000)"
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="Box Value"
              code="sigmaProp(SELF.value >= 1000000)"
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="With Variables"
              code={`val owner = PK("myKey")
val deadline = 600000
sigmaProp(owner || HEIGHT > deadline)`}
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="Math Operation"
              code="sigmaProp(SELF.value >= 1000 * 2)"
              onApply={handleApplyCode}
            />
            <PrebuiltExample
              label="Creation Height"
              code="sigmaProp(SELF.creationInfo._1 < HEIGHT)"
              onApply={handleApplyCode}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PrebuiltExample({
  label,
  code,
  onApply,
}: {
  label: string;
  code: string;
  onApply: (code: string) => void;
}) {
  return (
    <button
      onClick={() => onApply(code)}
      className="text-xs px-2 py-1 rounded bg-ergo-primary/30 text-ergo-accent hover:bg-ergo-primary/50 transition-colors border border-ergo-primary/50"
      title={code}
    >
      ⚡ {label}
    </button>
  );
}

function QuickAction({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs px-2 py-1 rounded bg-ergo-dark text-gray-400 hover:bg-ergo-light hover:text-white transition-colors"
    >
      {label}
    </button>
  );
}
