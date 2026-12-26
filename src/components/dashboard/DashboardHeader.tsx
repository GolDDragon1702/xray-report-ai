import { Menu, X } from "lucide-react";
import { DASHBOARD_TABS, type DashboardTab } from "./tabs";

interface DashboardHeaderProps {
  activeTab: DashboardTab;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export const DashboardHeader = ({ activeTab, isSidebarOpen, onToggleSidebar }: DashboardHeaderProps) => {
  const { title, description } = DASHBOARD_TABS.find((tab) => tab.id === activeTab)!;

  return (
    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="flex items-center justify-between px-4 lg:px-8 h-16">
        <div className="flex items-center gap-4">
          <button 
            onClick={onToggleSidebar}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
          >
            {isSidebarOpen ? <X className="w-5 h-5 lg:hidden" /> : <Menu className="w-5 h-5" />}
            <Menu className="w-5 h-5 hidden lg:block" />
          </button>
          <div>
            <h1 className="font-semibold text-lg">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground hidden sm:block">
              {description}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="text-primary font-medium">BS</span>
          </div>
        </div>
      </div>
    </header>
  );
};
