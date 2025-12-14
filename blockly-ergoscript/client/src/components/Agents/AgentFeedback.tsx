import { useWorkspaceStore } from "@/store";
import { useEffect, useRef } from "react";

export function AgentFeedback() {
  const { agentMessages } = useWorkspaceStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [agentMessages]);

  if (agentMessages.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-500 p-4 text-center">
        <div className="text-4xl mb-2 opacity-20">🤖</div>
        <p className="text-sm">
          Agents are standing by to help you build and learn.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e]">
      <div className="p-3 border-b border-[#333] font-semibold text-gray-300 flex items-center gap-2">
        <span>🤖</span> Agent Feedback
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={scrollRef}>
        {agentMessages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col gap-1 ${
              msg.sender === "Builder" ? "items-start" : "items-end"
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-gray-400 px-1">
              <span
                className={
                  msg.sender === "Builder" ? "text-blue-400" : "text-green-400"
                }
              >
                {msg.sender === "Builder" ? "🛠️ Builder" : "🎓 Tutor"}
              </span>
            </div>
            <div
              className={`max-w-[90%] rounded-lg p-3 text-sm ${
                msg.type === "error"
                  ? "bg-red-900/20 border border-red-900/50 text-red-200"
                  : msg.type === "success"
                  ? "bg-green-900/20 border border-green-900/50 text-green-200"
                  : "bg-[#2d2d2d] border border-[#333] text-gray-200"
              }`}
            >
              {msg.message}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
