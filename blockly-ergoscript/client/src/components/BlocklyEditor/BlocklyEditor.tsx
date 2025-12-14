import { useBlockly } from "@/hooks";

interface BlocklyEditorProps {
  className?: string;
}

export function BlocklyEditor({ className = "" }: BlocklyEditorProps) {
  const { containerRef } = useBlockly();

  return (
    <div className={`relative w-full h-full ${className}`}>
      {/* Web3 inspired gradient overlay border */}
      <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-cyan-500/10 via-purple-500/10 to-pink-500/10 pointer-events-none z-10" />
      
      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-16 h-16 border-l-2 border-t-2 border-cyan-500/40 rounded-tl-lg pointer-events-none z-10" />
      <div className="absolute top-0 right-0 w-16 h-16 border-r-2 border-t-2 border-purple-500/40 rounded-tr-lg pointer-events-none z-10" />
      <div className="absolute bottom-0 left-0 w-16 h-16 border-l-2 border-b-2 border-pink-500/40 rounded-bl-lg pointer-events-none z-10" />
      <div className="absolute bottom-0 right-0 w-16 h-16 border-r-2 border-b-2 border-cyan-500/40 rounded-br-lg pointer-events-none z-10" />
      
      {/* Blockly workspace container */}
      <div
        ref={containerRef}
        className="blockly-editor w-full h-full min-h-[400px] rounded-lg overflow-hidden"
      />
      
      {/* Subtle grid pattern overlay */}
      <div className="absolute inset-0 pointer-events-none z-0 opacity-5"
           style={{
             backgroundImage: `
               linear-gradient(rgba(0, 224, 255, 0.1) 1px, transparent 1px),
               linear-gradient(90deg, rgba(0, 224, 255, 0.1) 1px, transparent 1px)
             `,
             backgroundSize: '20px 20px'
           }}
      />
    </div>
  );
}