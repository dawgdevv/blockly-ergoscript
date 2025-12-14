interface ToolbarProps {
  onClear?: () => void;
  onExport?: () => void;
  onImport?: () => void;
  onSimulate?: () => void;
  onDeploy?: () => void;
}

export function Toolbar({
  onClear,
  onExport,
  onImport,
  onSimulate,
  onDeploy,
}: ToolbarProps) {
  return (
    <header className="h-14 bg-ergo-secondary border-b border-ergo-light flex items-center px-4 justify-between shrink-0">
      {/* Left: Logo & Title */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-gradient-to-br from-[#ff5722] to-[#ff9100] rounded flex items-center justify-center shadow-lg shadow-orange-900/20">
          <span className="text-white font-bold text-lg">Σ</span>
        </div>
        <div className="flex flex-col">
          <span className="text-gray-200 font-bold text-sm tracking-tight leading-none">
            ERGO
          </span>
          <span className="text-gray-500 text-[10px] font-medium tracking-widest leading-none">
            VISUAL CODER
          </span>
        </div>
      </div>

      {/* Center: Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onSimulate}
          className="flex items-center gap-2 bg-[#2da44e] hover:bg-[#2c974b] text-white px-4 py-1.5 rounded text-sm font-medium transition-all shadow-lg shadow-green-900/20 active:scale-95"
        >
          <span>▶</span> Run Simulation
        </button>
        <button
          onClick={onDeploy}
          className="flex items-center gap-2 bg-[#0969da] hover:bg-[#0860ca] text-white px-4 py-1.5 rounded text-sm font-medium transition-all shadow-lg shadow-blue-900/20 active:scale-95"
        >
          <span>🚀</span> Deploy to Testnet
        </button>
      </div>

      {/* Right: File Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onImport}
          className="text-gray-400 hover:text-white px-3 py-1.5 text-sm hover:bg-ergo-light rounded transition-colors"
        >
          Import
        </button>
        <button
          onClick={onExport}
          className="text-gray-400 hover:text-white px-3 py-1.5 text-sm hover:bg-[#2d2d2d] rounded transition-colors"
        >
          Export
        </button>
        <div className="w-px h-4 bg-[#333] mx-1" />
        <button
          onClick={onClear}
          className="text-red-400 hover:text-red-300 px-3 py-1.5 text-sm hover:bg-red-900/20 rounded transition-colors"
        >
          Clear
        </button>
      </div>
    </header>
  );
}
