import React from 'react';
import { 
  ClipboardList, 
  LayoutDashboard, 
  Building2, 
  Table2, 
  FileSpreadsheet, 
  Sparkles,
  Award
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'survey' | 'dashboard' | 'units' | 'responses' | 'sheets' | 'recommendations' | 'master_opd';
  setActiveTab: (tab: 'survey' | 'dashboard' | 'units' | 'responses' | 'sheets' | 'recommendations' | 'master_opd') => void;
  totalResponses: number;
  isSheetConnected?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  totalResponses,
  isSheetConnected = false,
}) => {
  const navItems = [
    {
      id: 'survey' as const,
      label: 'Isi Survei ASN',
      icon: ClipboardList,
      description: 'Formulir Kuisioner',
    },
    {
      id: 'dashboard' as const,
      label: 'Dashboard Eksekutif',
      icon: LayoutDashboard,
      description: 'Ringkasan & Indeks',
    },
    {
      id: 'units' as const,
      label: 'Analisis Unit Kerja (OPD)',
      icon: Building2,
      description: 'Komparasi & Ranking',
    },
    {
      id: 'recommendations' as const,
      label: 'Rekomendasi Strategis',
      icon: Sparkles,
      description: 'Aksi BKPSDM',
    },
    {
      id: 'responses' as const,
      label: 'Data Responden',
      icon: Table2,
      description: 'Tabel & Ekspor',
      badge: totalResponses,
    },
    {
      id: 'sheets' as const,
      label: 'Google Sheet Sync',
      icon: FileSpreadsheet,
      description: 'Integrasi Database',
      connected: isSheetConnected,
    },
  ];

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-lg">
      {/* Top Banner / Identity */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          
          {/* Logo & City Identity */}
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 via-blue-600 to-indigo-800 p-0.5 shadow-md flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center text-amber-400">
                <Award className="w-6 h-6" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
                  Pemerintah Kota Samarinda
                </span>
                <span className="text-xs text-slate-400 hidden sm:inline">•</span>
                <span className="text-xs text-slate-300 font-medium hidden sm:inline">
                  BKPSDM Kota Samarinda
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Survei Pemahaman Manajemen Talenta ASN
              </h1>
            </div>
          </div>

          {/* Live Counter & Quick Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-800/90 border border-slate-700/80 rounded-lg px-3.5 py-1.5 flex items-center gap-2.5">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <div className="text-xs">
                <span className="text-slate-400 block leading-tight">Total Responden</span>
                <span className="text-sm font-bold text-white leading-tight">
                  {totalResponses} <span className="text-xs font-normal text-slate-400">ASN</span>
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('survey')}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-sm transition flex items-center gap-1.5 border border-blue-400/30 active:scale-95"
            >
              <ClipboardList className="w-4 h-4" />
              <span>+ Form Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-slate-950/70 border-t border-slate-800/80 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto overflow-x-auto scrollbar-none">
          <nav className="flex space-x-1 sm:space-x-2 py-2 min-w-max">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-tab-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm font-semibold'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-blue-800 text-blue-100'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}

                  {item.connected && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" title="Terhubung Google Sheet" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
