import { RotateCcw } from 'lucide-react';
import { DockTab } from '../types/jetbot';

interface TopBarProps {
  activeTab: DockTab;
  onSelectTab: (tab: DockTab) => void;
  onResetBot: () => void;
}

const NAV_ITEMS: { id: DockTab; label: string }[] = [
  { id: 'explode', label: 'Tách bộ phận' },
  { id: 'functions', label: 'Chức năng AI' },
  { id: 'controls', label: 'Điều khiển phím' },
  { id: 'code', label: 'Lập trình Code' },
];

export function TopBar({ activeTab, onSelectTab, onResetBot }: TopBarProps) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-8 px-6 py-3 bg-[#0d131d] border-b border-slate-800 shrink-0">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('explode')}
        className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#76b900] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#76b900]"
      >
        JetBot 3D
      </button>

      {/* Zone 2: 4 concise single-line text links */}
      <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-7">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#76b900] ${
                isActive
                  ? 'text-white border-[#76b900]'
                  : 'text-slate-400 border-transparent hover:text-slate-100 hover:border-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onResetBot}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0b1017] bg-[#76b900] rounded-lg hover:bg-[#84cc16] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đặt lại Bot</span>
        </button>
      </div>
    </header>
  );
}
