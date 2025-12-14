import { ReactNode } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";

interface LayoutProps {
  header?: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function Layout({ header, sidebar, children, footer }: LayoutProps) {
  return (
    <div className="layout h-screen bg-ergo-dark flex flex-col overflow-hidden">
      {/* Header */}
      {header && <div className="layout-header shrink-0">{header}</div>}

      {/* Main Content */}
      <div className="layout-main flex-1 flex overflow-hidden relative">
        <PanelGroup direction="horizontal">
          {/* Sidebar */}
          {sidebar && (
            <>
              <Panel defaultSize={25} minSize={15} maxSize={40} id="sidebar">
                <aside className="h-full bg-ergo-secondary border-r border-ergo-light overflow-hidden flex flex-col">
                  {sidebar}
                </aside>
              </Panel>
              <PanelResizeHandle className="w-1 bg-[#333] hover:bg-ergo-primary transition-colors cursor-col-resize active:bg-ergo-primary" />
            </>
          )}

          {/* Content Area */}
          <Panel minSize={30} id="main-content">
            <main className="h-full w-full overflow-hidden relative flex flex-col">
              {children}
            </main>
          </Panel>
        </PanelGroup>
      </div>

      {/* Footer */}
      {footer && (
        <div className="layout-footer shrink-0 bg-ergo-secondary border-t border-ergo-light">
          {footer}
        </div>
      )}
    </div>
  );
}
