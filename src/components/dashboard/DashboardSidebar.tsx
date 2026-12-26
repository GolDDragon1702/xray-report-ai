import { Activity, LogOut, Settings } from "lucide-react";
import { DASHBOARD_TABS, type DashboardTab } from "./tabs";

interface DashboardSidebarProps {
  isOpen: boolean;
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onClose: () => void;
  onLogout: () => void;
}

export const DashboardSidebar = ({ isOpen, activeTab, onSelectTab, onClose, onLogout }: DashboardSidebarProps) => (
  <>
    <aside 
      className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0 lg:w-20'
      }`}
    >
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center flex-shrink-0">
              <Activity className="w-6 h-6 text-primary-foreground" />
            </div>
            {isOpen && <span className="font-bold text-lg">MedXRay AI</span>}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {DASHBOARD_TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                activeTab === item.id 
                  ? 'bg-primary text-primary-foreground shadow-md' 
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {isOpen && <span>{item.menuLabel}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-border space-y-2">
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200">
            <Settings className="w-5 h-5 flex-shrink-0" />
            {isOpen && <span>Cài đặt</span>}
          </button>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-destructive hover:bg-destructive/10 transition-all duration-200"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {isOpen && <span>Đăng xuất</span>}
          </button>
        </div>
      </div>
    </aside>

    {/* Mobile overlay */}
    {isOpen && (
      <div 
        className="fixed inset-0 bg-foreground/20 backdrop-blur-sm lg:hidden z-40"
        onClick={onClose}
      />
    )}
  </>
);
