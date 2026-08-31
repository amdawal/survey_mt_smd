import React, { useState, useEffect } from 'react';
import { SurveyForm } from './components/SurveyForm';
import { DashboardOverview } from './components/DashboardOverview';
import { UnitAnalysis } from './components/UnitAnalysis';
import { ResponsesTable } from './components/ResponsesTable';
import { StrategicRecommendations } from './components/StrategicRecommendations';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { MasterOpdManager } from './components/MasterOpdManager';
import { 
  getStoredResponses, 
  saveResponse, 
  deleteResponse, 
  getStoredSheetConfig,
  getCloudResponsesAsync,
  resetToSampleDataAsync,
  clearAllResponses
} from './services/storageService';
import { 
  subscribeToSurveyResponses, 
  fetchMasterOPDFromFirestore, 
  subscribeToMasterOPD,
  getLocalMasterOPD 
} from './services/firebaseService';
import { SheetConfig, SurveyResponse, UnitKerjaOption } from './types';
import { SAMARINDA_OPD_LIST } from './data/constants';
import { 
  Building2, 
  ShieldCheck, 
  ClipboardList,
  LayoutDashboard,
  Sparkles,
  Table2,
  FileSpreadsheet,
  Menu,
  X,
  CheckCircle2,
  RefreshCw,
  Lock,
  LogOut,
  UserCheck,
  KeyRound,
  Cloud,
  Database,
  FileDown
} from 'lucide-react';

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return (
      localStorage.getItem('bkpsdm_admin_logged_in') === 'true' ||
      sessionStorage.getItem('bkpsdm_admin_logged_in') === 'true'
    );
  });
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [adminModalMode, setAdminModalMode] = useState<'login' | 'change_password'>('login');
  const [activeTab, setActiveTab] = useState<'survey' | 'dashboard' | 'units' | 'responses' | 'sheets' | 'recommendations' | 'master_opd'>(() => {
    const isLogged = localStorage.getItem('bkpsdm_admin_logged_in') === 'true' || sessionStorage.getItem('bkpsdm_admin_logged_in') === 'true';
    return isLogged ? 'dashboard' : 'survey';
  });
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [opdList, setOpdList] = useState<UnitKerjaOption[]>(() => getLocalMasterOPD());
  const [sheetConfig, setSheetConfig] = useState<SheetConfig>(getStoredSheetConfig());
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' } | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [isCloudLoading, setIsCloudLoading] = useState<boolean>(false);

  // Check URL parameters for direct admin login prompt
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1' || params.get('login') === '1') {
      setShowAdminModal(true);
    }
  }, []);

  // Inisialisasi data dari Firebase Firestore Cloud Database & Pasang Real-Time Listener
  useEffect(() => {
    // 1. Tampilkan cache lokal instan agar UI responsif
    const cached = getStoredResponses();
    if (cached) {
      setResponses(cached);
    }

    // 2. Tarik data realtime terbaru dari Firebase Firestore
    setIsCloudLoading(true);
    getCloudResponsesAsync().then((cloudData) => {
      if (cloudData && cloudData.length > 0) {
        setResponses(cloudData);
      }
      setIsCloudLoading(false);
    }).catch(() => {
      setIsCloudLoading(false);
    });

    // 3. Pasang Listener Real-Time Firestore (onSnapshot) untuk Respon Survei
    const unsubscribeResponses = subscribeToSurveyResponses((liveItems) => {
      if (liveItems && liveItems.length > 0) {
        setResponses(prev => {
          const map = new Map<string, SurveyResponse>();
          // Add current local
          prev.forEach(r => map.set(r.id, r));
          // Add / update with live Firestore
          liveItems.forEach(r => map.set(r.id, r));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
          );
        });
      }
    });

    // 4. Tarik dan Pasang Listener Real-Time Firestore untuk Master OPD
    fetchMasterOPDFromFirestore().then((initialOpds) => {
      if (initialOpds && initialOpds.length > 0) {
        setOpdList(initialOpds);
      }
    });

    const unsubscribeOpd = subscribeToMasterOPD((liveOpds) => {
      if (liveOpds && liveOpds.length > 0) {
        setOpdList(liveOpds);
      }
    });

    return () => {
      unsubscribeResponses();
      unsubscribeOpd();
    };
  }, []);

  const showNotification = (message: string, type: 'success' | 'info' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4500);
  };

  const handleAdminLoginSuccess = () => {
    localStorage.setItem('bkpsdm_admin_logged_in', 'true');
    sessionStorage.setItem('bkpsdm_admin_logged_in', 'true');
    setIsAdmin(true);
    setShowAdminModal(false);
    setActiveTab('dashboard');
    showNotification('Selamat datang! Mode Pengelola BKPSDM aktif.');
  };

  const handleAdminLogout = () => {
    localStorage.removeItem('bkpsdm_admin_logged_in');
    sessionStorage.removeItem('bkpsdm_admin_logged_in');
    setIsAdmin(false);
    setActiveTab('survey');
    showNotification('Kembali ke Mode Responden Kuisioner ASN.', 'info');
  };

  const handleSurveySubmitted = async (newResponse: SurveyResponse) => {
    // Simpan ke Firebase Firestore Cloud Database
    const result = await saveResponse(newResponse);
    setResponses(prev => [newResponse, ...prev.filter(r => r.id !== newResponse.id)]);
    
    if (result.cloudSent) {
      showNotification('Terima kasih! Respon Anda berhasil disimpan permanen di Database Cloud Firebase BKPSDM.');
    } else {
      showNotification('Respon survei Anda berhasil disimpan.');
    }
  };

  const handleDeleteResponse = async (id: string) => {
    if (confirm('Apakah Anda yakin ingin menghapus data respon survei ini dari Database Cloud Firebase?')) {
      await deleteResponse(id);
      setResponses(prev => prev.filter(r => r.id !== id));
      showNotification('Data respon berhasil dihapus dari database cloud.', 'info');
    }
  };

  const handleRefreshCloud = async () => {
    setIsCloudLoading(true);
    try {
      const cloudData = await getCloudResponsesAsync();
      setResponses(cloudData);
      showNotification(`Sinkronisasi selesai! Berhasil memuat ${cloudData.length} data respon real.`);
    } catch (e) {
      showNotification('Gagal menarik data terbaru dari Cloud Firestore.', 'info');
    } finally {
      setIsCloudLoading(false);
    }
  };

  const handleImportResponses = (newItems: SurveyResponse[]) => {
    setResponses(prev => {
      const map = new Map<string, SurveyResponse>();
      prev.forEach(r => map.set(r.id, r));
      newItems.forEach(r => map.set(r.id, r));
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
    });
    showNotification(`Berhasil mengimpor ${newItems.length} data survei ke sistem & Cloud!`);
  };

  const handleResetSampleData = async () => {
    if (confirm('Perhatian: Seluruh data akan di-reset ke data simulasi realistis awal (85+ data OPD Samarinda) di Firebase Firestore. Lanjutkan?')) {
      setIsCloudLoading(true);
      const fresh = await resetToSampleDataAsync();
      setResponses(fresh);
      setIsCloudLoading(false);
      showNotification('85+ Data simulasi realistis OPD Samarinda berhasil disinkronkan ke Firebase Firestore!');
    }
  };

  const handleClearAll = () => {
    if (confirm('Peringatan: Seluruh data survei akan DIHAPUS BERSIH (0 responden). Lanjutkan?')) {
      clearAllResponses();
      setResponses([]);
      showNotification('Seluruh data responden telah dikosongkan.', 'info');
    }
  };

  const navLinks = [
    {
      id: 'dashboard' as const,
      label: 'Ringkasan Dashboard',
      subtitle: 'Analitik & Indeks',
      icon: LayoutDashboard,
    },
    {
      id: 'units' as const,
      label: 'Analisis Unit Kerja',
      subtitle: 'Komparasi OPD',
      icon: Building2,
    },
    {
      id: 'recommendations' as const,
      label: 'Rekomendasi Strategis',
      subtitle: 'Aksi Kebijakan',
      icon: Sparkles,
    },
    {
      id: 'responses' as const,
      label: 'Responden Survei',
      subtitle: 'Data Cloud & Ekspor',
      icon: Table2,
      badge: responses.length,
    },
    {
      id: 'master_opd' as const,
      label: 'Kelola Master OPD',
      subtitle: 'Injek Data Excel',
      icon: Building2,
      badge: opdList.length,
    },
    {
      id: 'survey' as const,
      label: 'Kuisioner ASN',
      subtitle: 'Formulir Survei',
      icon: ClipboardList,
      highlight: true,
    },
    {
      id: 'sheets' as const,
      label: 'Google Sheet Sync',
      subtitle: 'Integrasi Sekunder',
      icon: FileSpreadsheet,
      connected: sheetConfig.isConnected,
    },
  ];

  const getActiveTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Monitoring Manajemen Talenta ASN';
      case 'units': return 'Analisis Literasi Manajemen Talenta Per OPD';
      case 'recommendations': return 'Rekomendasi Strategis & Rencana Aksi BKPSDM';
      case 'responses': return 'Basis Data Responden Survei Talenta (Firebase Cloud)';
      case 'master_opd': return 'Kelola Master OPD & Injek Data Excel';
      case 'survey': return 'Kuisioner Pemahaman Manajemen Talenta ASN';
      case 'sheets': return 'Integrasi Ekspor & Sinkronisasi Google Sheets';
      default: return 'Monitoring Manajemen Talenta ASN';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 selection:bg-emerald-500 selection:text-white">
      
      {/* Admin Login & Password Modal */}
      <AdminLoginModal
        isOpen={showAdminModal}
        initialMode={adminModalMode}
        onClose={() => setShowAdminModal(false)}
        onLoginSuccess={handleAdminLoginSuccess}
      />

      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 animate-fade-in text-xs sm:text-sm">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. ADMIN MODE: SIDEBAR NAVIGATION (Hanya Tampil Jika Login Sebagai Admin)  */}
      {/* ========================================================================= */}
      {isAdmin && (
        <>
          {/* Mobile Sidebar Overlay */}
          {mobileSidebarOpen && (
            <div 
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 lg:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            />
          )}

          {/* Bento Sidebar */}
          <aside 
            className={`fixed lg:sticky top-0 h-screen w-64 bg-slate-900 flex flex-col text-white z-50 transition-transform duration-300 ease-in-out shrink-0 border-r border-slate-800 ${
              mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            {/* Sidebar Header / Brand */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img 
                  src="/logo_samarinda.svg" 
                  alt="Lambang Kota Samarinda" 
                  className="w-10 h-10 object-contain shrink-0 drop-shadow-md"
                  referrerPolicy="no-referrer"
                />
                <div className="leading-tight">
                  <p className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-wider">
                    PEMKOT SAMARINDA
                  </p>
                  <p className="font-bold text-sm text-slate-100">
                    BKPSDM TALENTA
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setMobileSidebarOpen(false)}
                className="lg:hidden text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sidebar Navigation */}
            <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
              <div className="flex items-center justify-between px-3 py-1 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Panel Pengelola
                </span>
                <span className="text-[9px] font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                  <Cloud className="w-2.5 h-2.5 text-emerald-400" />
                  FIREBASE CLOUD
                </span>
              </div>

              {navLinks.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`sidebar-tab-${item.id}`}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full p-3 rounded-xl flex items-center justify-between text-xs sm:text-sm font-medium transition-all text-left group cursor-pointer ${
                      isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm font-semibold'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                        isActive 
                          ? 'bg-emerald-500/20 text-emerald-400' 
                          : 'bg-slate-800 text-slate-400 group-hover:text-slate-200 group-hover:bg-slate-700'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className={isActive ? 'text-emerald-300 font-bold' : 'text-slate-200'}>
                          {item.label}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>

                    {item.badge !== undefined && (
                      <span className="bg-slate-800 text-slate-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-700">
                        {item.badge}
                      </span>
                    )}

                    {item.id === 'sheets' && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        sheetConfig.isConnected ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {sheetConfig.isConnected ? 'Terkoneksi' : 'Koneksi'}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Footer Bento Box */}
            <div className="p-4 border-t border-slate-800 space-y-3">
              <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-[11px] font-bold text-slate-200">Firebase Firestore</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400">{responses.length} Responden</span>
                </div>
                <button
                  onClick={() => {
                    setAdminModalMode('change_password');
                    setShowAdminModal(true);
                  }}
                  className="w-full mt-2 py-1.5 px-3 bg-slate-700/60 hover:bg-slate-700 text-slate-200 border border-slate-600/50 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  title="Ubah password pengelola BKPSDM"
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Ganti Password Admin</span>
                </button>
                <button
                  onClick={handleAdminLogout}
                  className="w-full mt-1.5 py-1.5 px-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar ke Mode ASN</span>
                </button>
              </div>

              <div className="flex items-center justify-between text-[9px] text-slate-500 uppercase tracking-wider font-semibold">
                <span>BKPSDM SAMARINDA</span>
                <span className="text-emerald-500 font-bold">FIREBASE REAL-TIME</span>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN WORKSPACE AREA                                                     */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        
        {/* Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            
            {/* Samarinda Emblem / Brand */}
            {!isAdmin ? (
              <img 
                src="/logo_samarinda.svg" 
                alt="Lambang Kota Samarinda" 
                className="w-10 h-10 object-contain shrink-0 drop-shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <img 
                src="/logo_samarinda.svg" 
                alt="Lambang Kota Samarinda" 
                className="w-8 h-8 object-contain shrink-0 drop-shadow-xs hidden lg:block"
                referrerPolicy="no-referrer"
              />
            )}

            <div>
              <h1 className="font-extrabold text-sm sm:text-base text-slate-900 tracking-tight flex items-center gap-2">
                {isAdmin ? getActiveTabTitle() : 'Kuisioner Pemahaman Manajemen Talenta ASN'}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium hidden sm:block">
                Pemerintah Kota Samarinda • BKPSDM Kota Samarinda
              </p>
            </div>
          </div>

          {/* Right Header Status & Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3 text-xs">
            {/* Cloud Database Indicator (Only shown in Admin mode) */}
            {isAdmin && (
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-emerald-50/80 border-emerald-200 text-emerald-800 text-xs font-semibold" title="Database Firestore Cloud Terhubung Secara Permanen">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span>Firebase Cloud DB</span>
              </div>
            )}

            {isAdmin ? (
              <>
                <button
                  id="header-btn-sheets"
                  onClick={() => setActiveTab('sheets')}
                  title="Buka pengaturan sinkronisasi Google Sheets"
                  className={`flex items-center gap-2 border px-3 py-1.5 rounded-xl transition cursor-pointer active:scale-95 ${
                    activeTab === 'sheets'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700 font-medium'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">
                    {sheetConfig.isConnected ? 'Google Sheets (Tersambung)' : 'Google Sheet Sync'}
                  </span>
                  <span className={`w-2 h-2 rounded-full ${sheetConfig.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                </button>

                <button
                  onClick={() => {
                    setAdminModalMode('change_password');
                    setShowAdminModal(true);
                  }}
                  title="Ubah Password Akun Pengelola BKPSDM"
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 text-xs active:scale-95 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Ganti Password</span>
                </button>

                <button
                  onClick={handleAdminLogout}
                  className="bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 font-semibold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 text-xs active:scale-95 cursor-pointer"
                  title="Keluar dari mode admin dan kembali ke tampilan pengisian kuisioner ASN"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mode ASN</span>
                </button>
              </>
            ) : (
              <button
                id="btn-open-admin-menu"
                onClick={() => {
                  setAdminModalMode('login');
                  setShowAdminModal(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold px-4 py-2 rounded-xl shadow-sm transition flex items-center gap-2 text-xs sm:text-sm cursor-pointer"
                title="Akses halaman dashboard monitoring khusus Tim BKPSDM Kota Samarinda"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-100" />
                <span>Menu Admin / Pengelola BKPSDM</span>
              </button>
            )}
          </div>
        </header>

        {/* Horizontal Quick-Tab Bar for Admin on Mobile */}
        {isAdmin && (
          <div className="bg-white border-b border-slate-200 px-4 sm:px-8 py-2 overflow-x-auto scrollbar-none flex items-center gap-2 lg:hidden">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* View Router */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {(!isAdmin || activeTab === 'survey') && (
            <SurveyForm
              isAdmin={isAdmin}
              opdList={opdList}
              onSurveySubmitted={handleSurveySubmitted}
              onNavigateToDashboard={() => {
                if (isAdmin) setActiveTab('dashboard');
              }}
            />
          )}

          {isAdmin && activeTab === 'dashboard' && (
            <DashboardOverview
              responses={responses}
              onSelectUnit={(unit) => {
                setActiveTab('units');
              }}
              onNavigateToRecommendations={() => setActiveTab('recommendations')}
              onNavigateToSheets={() => setActiveTab('sheets')}
            />
          )}

          {isAdmin && activeTab === 'units' && (
            <UnitAnalysis
              responses={responses}
            />
          )}

          {isAdmin && activeTab === 'recommendations' && (
            <StrategicRecommendations
              responses={responses}
              onNavigateToUnits={() => setActiveTab('units')}
            />
          )}

          {isAdmin && activeTab === 'responses' && (
            <ResponsesTable
              responses={responses}
              onDeleteResponse={handleDeleteResponse}
              onResetSampleData={handleResetSampleData}
              onClearAll={handleClearAll}
              onRefreshCloud={handleRefreshCloud}
              onImportResponses={handleImportResponses}
              isCloudLoading={isCloudLoading}
            />
          )}

          {isAdmin && activeTab === 'master_opd' && (
            <MasterOpdManager
              opdList={opdList}
              responses={responses}
              onRefreshOpdList={(newList) => {
                if (newList && Array.isArray(newList) && newList.length > 0) {
                  setOpdList(newList);
                } else {
                  fetchMasterOPDFromFirestore().then((list) => {
                    if (list && list.length > 0) setOpdList(list);
                  });
                }
                // Refresh responses cache as well in case an OPD name changed
                const latestResponses = getStoredResponses();
                if (latestResponses && latestResponses.length > 0) {
                  setResponses(latestResponses);
                }
              }}
              onNotification={showNotification}
            />
          )}

          {isAdmin && activeTab === 'sheets' && (
            <GoogleSheetsModal
              responses={responses}
              onConfigUpdated={(cfg) => setSheetConfig(cfg)}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 text-slate-500 text-xs py-6 px-6 sm:px-8 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-600 font-medium">
              <div className="w-5 h-5 bg-emerald-600 rounded text-white font-bold text-xs flex items-center justify-center">S</div>
              <span>Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM) Kota Samarinda</span>
            </div>
            
            <div className="flex items-center gap-4 text-[11px] text-slate-400">
              <span>
                Pemerintah Kota Samarinda • © 2026
              </span>
              {!isAdmin && (
                <button
                  onClick={() => setShowAdminModal(true)}
                  className="text-slate-400 hover:text-emerald-700 underline font-medium cursor-pointer"
                >
                  Pengelola BKPSDM
                </button>
              )}
            </div>
          </div>
        </footer>

      </div>
    </div>
  );
}
