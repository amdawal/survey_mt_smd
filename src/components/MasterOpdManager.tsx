import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Building2, 
  FileSpreadsheet, 
  Upload, 
  Download, 
  Trash2, 
  Plus, 
  Pencil,
  Search, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  ArrowRight, 
  Database,
  Cloud,
  FileCheck,
  HelpCircle,
  Sparkles,
  Info,
  Layers,
  X,
  FileDown
} from 'lucide-react';
import { UnitKerjaOption, SurveyResponse } from '../types';
import { 
  parseOPDExcelFile, 
  downloadOPDExcelTemplate, 
  exportMasterOPDToExcel,
  ParseOPDResult 
} from '../services/opdExcelService';
import { 
  batchSaveMasterOPDToFirestore, 
  deleteMasterOPDFromFirestore,
  updateMasterOPDInFirestore,
  fetchMasterOPDFromFirestore 
} from '../services/firebaseService';
import { SAMARINDA_OPD_LIST } from '../data/constants';

interface MasterOpdManagerProps {
  opdList: UnitKerjaOption[];
  responses: SurveyResponse[];
  onRefreshOpdList?: (updatedList?: UnitKerjaOption[]) => void;
  onNotification?: (message: string, type?: 'success' | 'info') => void;
}

export const MasterOpdManager: React.FC<MasterOpdManagerProps> = ({
  opdList,
  responses,
  onRefreshOpdList,
  onNotification
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('SEMUA');
  
  // File Upload / Excel State
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParseOPDResult | null>(null);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isInjecting, setIsInjecting] = useState<boolean>(false);
  const [injectMode, setInjectMode] = useState<'replace' | 'append'>('replace');
  
  // Manual Add Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newOpdName, setNewOpdName] = useState<string>('');
  const [newOpdCategory, setNewOpdCategory] = useState<UnitKerjaOption['category']>('Dinas');
  const [newOpdTotalPNS, setNewOpdTotalPNS] = useState<string>('');
  const [isSavingManual, setIsSavingManual] = useState<boolean>(false);

  // Edit OPD Modal State
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editingOpd, setEditingOpd] = useState<UnitKerjaOption | null>(null);
  const [editOpdName, setEditOpdName] = useState<string>('');
  const [editOpdCategory, setEditOpdCategory] = useState<UnitKerjaOption['category']>('Dinas');
  const [editOpdTotalPNS, setEditOpdTotalPNS] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hitung jumlah responden survei per OPD
  const respondentCountPerOpd = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      if (r.unitKerja) {
        counts[r.unitKerja] = (counts[r.unitKerja] || 0) + 1;
      }
    });
    return counts;
  }, [responses]);

  // Daftar kategori yang tersedia
  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(opdList.map(o => o.category || 'Lainnya')));
    return ['SEMUA', ...cats.sort()];
  }, [opdList]);

  // Filtered OPDs for the table
  const filteredOpds = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return opdList.filter(opd => {
      const matchCat = categoryFilter === 'SEMUA' || opd.category === categoryFilter;
      if (!matchCat) return false;
      if (!term) return true;
      return (
        opd.name.toLowerCase().includes(term) ||
        opd.id.toLowerCase().includes(term) ||
        opd.category.toLowerCase().includes(term)
      );
    });
  }, [opdList, searchTerm, categoryFilter]);

  // Handle file select
  const handleFileChange = async (file: File) => {
    setSelectedFile(file);
    setIsParsing(true);
    setParseResult(null);

    try {
      const result = await parseOPDExcelFile(file);
      setParseResult(result);
    } catch (err) {
      setParseResult({
        success: false,
        data: [],
        totalRows: 0,
        validCount: 0,
        skippedCount: 0,
        errors: ['Terjadi kesalahan saat memproses file Excel.'],
        warnings: []
      });
    } finally {
      setIsParsing(false);
    }
  };

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.name.match(/\.(xlsx|xls|csv)$/i)) {
        handleFileChange(file);
      } else {
        alert('Mohon pilih file format Excel (.xlsx, .xls) atau CSV.');
      }
    }
  };

  // Execute Excel Injection to Firestore Database
  const handleInjectToDatabase = async () => {
    if (!parseResult || parseResult.data.length === 0) return;

    const confirmMsg = injectMode === 'replace'
      ? `Apakah Anda yakin ingin MENGGANTI SELURUH master OPD di database Firestore dengan ${parseResult.data.length} OPD baru dari file Excel ini?`
      : `Apakah Anda yakin ingin MENAMBAHKAN ${parseResult.data.length} OPD dari Excel ini ke database Firestore saat ini?`;

    if (!confirm(confirmMsg)) return;

    setIsInjecting(true);
    try {
      const result = await batchSaveMasterOPDToFirestore(
        parseResult.data, 
        injectMode === 'replace'
      );

      if (result.success) {
        if (onNotification) {
          onNotification(
            `Sukses! Berhasil menginjek ${result.count} data OPD langsung ke Database Firebase Firestore.`,
            'success'
          );
        }
        // Reset state & refresh
        setSelectedFile(null);
        setParseResult(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (onRefreshOpdList) onRefreshOpdList(result.updatedList);
      } else {
        alert(`Gagal menginjek data: ${result.error || 'Terjadi kesalahan'}`);
      }
    } catch (err: unknown) {
      alert(`Gagal menginjek ke database: ${err instanceof Error ? err.message : 'Error'}`);
    } finally {
      setIsInjecting(false);
    }
  };

  // Delete an individual OPD
  const handleDeleteOpd = async (opd: UnitKerjaOption) => {
    const respondents = respondentCountPerOpd[opd.name] || 0;
    const warning = respondents > 0 
      ? `PERINGATAN: OPD "${opd.name}" telah memiliki ${respondents} respon survei ASN. Menghapus OPD dari master tidak menghapus data survei yang sudah masuk, namun OPD ini tidak akan muncul lagi di pilihan form. Lanjutkan?`
      : `Hapus OPD "${opd.name}" dari master database?`;

    if (confirm(warning)) {
      const res = await deleteMasterOPDFromFirestore(opd.id);
      if (res.success) {
        if (onNotification) onNotification(`OPD "${opd.name}" berhasil dihapus dari database.`, 'info');
        if (onRefreshOpdList) onRefreshOpdList(res.updatedList);
      }
    }
  };

  // Reset to default Samarinda OPD list
  const handleResetToDefault = async () => {
    if (confirm('Apakah Anda yakin ingin me-reset Master OPD ke 40+ Daftar Standar Resmi Perangkat Daerah Kota Samarinda?')) {
      setIsInjecting(true);
      const res = await batchSaveMasterOPDToFirestore(SAMARINDA_OPD_LIST, true);
      setIsInjecting(false);
      if (onNotification) onNotification('Master OPD berhasil di-reset ke daftar standar resmi Kota Samarinda.', 'success');
      if (onRefreshOpdList) onRefreshOpdList(res.updatedList);
    }
  };

  // Open Edit Modal
  const handleOpenEditModal = (opd: UnitKerjaOption) => {
    setEditingOpd(opd);
    setEditOpdName(opd.name);
    setEditOpdCategory(opd.category || 'Dinas');
    setEditOpdTotalPNS(opd.totalPNSApprox ? String(opd.totalPNSApprox) : '');
    setShowEditModal(true);
  };

  // Save Edited OPD
  const handleSaveEditOpd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOpd || !editOpdName.trim()) return;

    setIsSavingEdit(true);
    const updatedData = {
      name: editOpdName.trim(),
      category: editOpdCategory,
      totalPNSApprox: editOpdTotalPNS ? parseInt(editOpdTotalPNS, 10) : undefined,
      oldName: editingOpd.name
    };

    const res = await updateMasterOPDInFirestore(editingOpd.id, updatedData);
    setIsSavingEdit(false);

    if (res.success) {
      if (onNotification) {
        onNotification(`Perangkat Daerah "${editOpdName.trim()}" berhasil diperbarui.`, 'success');
      }
      setShowEditModal(false);
      setEditingOpd(null);
      if (onRefreshOpdList) onRefreshOpdList(res.updatedList);
    } else {
      alert(`Gagal mengubah data OPD: ${res.error || 'Terjadi kesalahan'}`);
    }
  };

  // Add OPD manually
  const handleAddManualOpd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOpdName.trim()) return;

    setIsSavingManual(true);
    const newId = newOpdName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .slice(0, 40);

    const newOpd: UnitKerjaOption = {
      id: newId,
      name: newOpdName.trim(),
      category: newOpdCategory,
      totalPNSApprox: newOpdTotalPNS ? parseInt(newOpdTotalPNS, 10) : undefined
    };

    const result = await batchSaveMasterOPDToFirestore([newOpd], false);
    setIsSavingManual(false);

    if (result.success) {
      if (onNotification) onNotification(`OPD "${newOpd.name}" berhasil ditambahkan ke database.`, 'success');
      setShowAddModal(false);
      setNewOpdName('');
      setNewOpdTotalPNS('');
      if (onRefreshOpdList) onRefreshOpdList(result.updatedList);
    } else {
      alert('Gagal menambahkan OPD.');
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Top Header Banner */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Fitur Pengelola BKPSDM
              </span>
              <span className="text-xs text-slate-400">
                Sinkronisasi Database Firebase
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <Building2 className="w-8 h-8 text-emerald-400" />
              Kelola Master Perangkat Daerah (OPD)
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Atur daftar unit kerja yang muncul pada formulir kuisioner ASN Kota Samarinda. Anda dapat <strong>menginjek data langsung dari file Excel (.xlsx / .csv)</strong> ke database cloud atau menambahkan manual.
            </p>
          </div>

          {/* Quick Action Tools */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={downloadOPDExcelTemplate}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer active:scale-95"
              title="Unduh template Excel siap pakai"
            >
              <FileDown className="w-4 h-4 text-emerald-400" />
              <span>Unduh Template Excel</span>
            </button>

            <button
              onClick={() => exportMasterOPDToExcel(opdList)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md cursor-pointer active:scale-95"
              title="Ekspor seluruh data OPD aktif saat ini ke Excel"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Master OPD ({opdList.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. KOTAK INJEK DATA DARI EXCEL LANGSUNG KE FIREBASE DATABASE              */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                Injek Data OPD dari Excel ke Database Cloud
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                  Firebase Direct
                </span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-500">
                Unggah file spreadsheet daftar OPD untuk otomatis disimpan dan disinkronkan ke seluruh pengguna
              </p>
            </div>
          </div>

          <button
            onClick={downloadOPDExcelTemplate}
            className="text-xs text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1.5 underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Format Kolom Excel Sesuai Standar</span>
          </button>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 ${
            dragOver
              ? 'border-emerald-500 bg-emerald-50/80 scale-[1.01]'
              : selectedFile
              ? 'border-emerald-400 bg-emerald-50/40'
              : 'border-slate-300 hover:border-emerald-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx, .xls, .csv"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleFileChange(e.target.files[0]);
              }
            }}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
              selectedFile ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}>
              {isParsing ? (
                <RefreshCw className="w-6 h-6 animate-spin" />
              ) : selectedFile ? (
                <FileCheck className="w-7 h-7" />
              ) : (
                <Upload className="w-7 h-7" />
              )}
            </div>

            {selectedFile ? (
              <div>
                <p className="font-bold text-sm sm:text-base text-slate-900">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ukuran: {(selectedFile.size / 1024).toFixed(1)} KB • Klik untuk ganti file
                </p>
              </div>
            ) : (
              <div>
                <p className="font-bold text-sm sm:text-base text-slate-800">
                  Klik atau seret file Excel / CSV ke sini
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Mendukung format <strong>.xlsx, .xls, atau .csv</strong>. Sistem otomatis mendeteksi kolom Nama OPD, Kategori, dan Estimasi Jumlah ASN.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Parsing Preview & Action Controls */}
        {parseResult && (
          <div className="mt-6 border border-slate-200 rounded-2xl p-5 bg-slate-50 space-y-5 animate-in fade-in duration-200">
            
            {/* Status Info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold ${
                  parseResult.success ? 'bg-emerald-600' : 'bg-rose-600'
                }`}>
                  {parseResult.success ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Hasil Pembacaan File Excel
                  </h4>
                  <p className="text-xs text-slate-600">
                    Ditemukan <strong>{parseResult.validCount}</strong> baris data OPD valid dari total {parseResult.totalRows} baris.
                  </p>
                </div>
              </div>

              {/* Injection Mode Toggle */}
              <div className="flex items-center gap-2 bg-white border border-slate-200 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setInjectMode('replace')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    injectMode === 'replace'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ganti Penuh (Replace)
                </button>
                <button
                  type="button"
                  onClick={() => setInjectMode('append')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    injectMode === 'append'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tambahkan (Append)
                </button>
              </div>
            </div>

            {/* Warnings or errors */}
            {parseResult.warnings.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-700" />
                  Catatan Pembacaan:
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                  {parseResult.warnings.slice(0, 3).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Table Preview (Top 5 rows) */}
            {parseResult.data.length > 0 && (
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Pratinjau Data yang Akan Diinjek ke Database:
                </p>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white max-h-48 overflow-y-auto text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">No</th>
                        <th className="p-2.5">Nama Perangkat Daerah (OPD)</th>
                        <th className="p-2.5">Kategori</th>
                        <th className="p-2.5 text-right">Est. ASN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parseResult.data.map((opd, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-2.5 text-slate-500 font-medium">{i + 1}</td>
                          <td className="p-2.5 font-bold text-slate-900">{opd.name}</td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              {opd.category}
                            </span>
                          </td>
                          <td className="p-2.5 text-right text-slate-600 font-medium">
                            {opd.totalPNSApprox || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Execute Button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setParseResult(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl transition cursor-pointer"
              >
                Batalkan
              </button>

              <button
                type="button"
                disabled={isInjecting || parseResult.data.length === 0}
                onClick={handleInjectToDatabase}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-2 cursor-pointer active:scale-95"
              >
                {isInjecting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menginjek ke Firebase...</span>
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    <span>Injek {parseResult.data.length} OPD ke Database Sekarang</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. TABEL MASTER OPD AKTIF & FITUR PENCARIAN                                 */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        
        {/* Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              Daftar Master OPD Aktif di Database
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-900 text-white">
                {opdList.length} OPD
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              Perangkat Daerah yang saat ini tersedia pada formulir kuisioner ASN Samarinda
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah OPD Manual</span>
            </button>

            <button
              onClick={handleResetToDefault}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 border border-slate-200 cursor-pointer active:scale-95"
              title="Kembalikan ke 40+ OPD Standar Samarinda"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
              <span>Reset ke Standar</span>
            </button>
          </div>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama OPD, singkatan (BKPSDM, Bappeda, dsb)..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            {availableCategories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Master OPD Table */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="p-3.5 w-12 text-center">No</th>
                  <th className="p-3.5">Nama Perangkat Daerah / Unit Kerja</th>
                  <th className="p-3.5 w-32">Kategori</th>
                  <th className="p-3.5 w-32 text-center">Responden Masuk</th>
                  <th className="p-3.5 w-24 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOpds.length > 0 ? (
                  filteredOpds.map((opd, idx) => {
                    const respCount = respondentCountPerOpd[opd.name] || 0;
                    return (
                      <tr key={opd.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3.5 text-center text-slate-400 font-medium">{idx + 1}</td>
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900">{opd.name}</p>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">ID: {opd.id}</p>
                        </td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs">
                            {opd.category}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          {respCount > 0 ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-xs">
                              {respCount} ASN
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">-</span>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(opd)}
                              title="Ubah nama / data OPD ini"
                              className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOpd(opd)}
                              title="Hapus OPD ini dari master"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500 text-xs sm:text-sm">
                      <Building2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="font-bold text-slate-700">Tidak ada data OPD yang cocok</p>
                      <p className="text-slate-400 text-xs mt-1">Coba kata kunci pencarian lain atau pilih kategori Semua.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>Menampilkan <strong>{filteredOpds.length}</strong> dari total {opdList.length} OPD aktif</span>
          <span className="text-emerald-700 font-medium flex items-center gap-1">
            <Cloud className="w-3.5 h-3.5" />
            Tersimpan Permanen di Firebase Cloud
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MODAL TAMBAH OPD MANUAL                                                */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Tambah OPD Manual
                  </h3>
                  <p className="text-xs text-slate-500">
                    Masukkan nama unit kerja baru ke master database
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddManualOpd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Nama Perangkat Daerah / OPD <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newOpdName}
                  onChange={(e) => setNewOpdName(e.target.value)}
                  placeholder="Contoh: Dinas Pariwisata dan Ekonomi Kreatif"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Kategori OPD
                </label>
                <select
                  value={newOpdCategory}
                  onChange={(e) => setNewOpdCategory(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="Badan">Badan Daerah</option>
                  <option value="Dinas">Dinas Daerah</option>
                  <option value="Sekretariat">Sekretariat</option>
                  <option value="Inspektorat">Inspektorat</option>
                  <option value="Kecamatan">Kecamatan</option>
                  <option value="RSUD">RSUD</option>
                  <option value="Satuan">Satuan (Satpol PP)</option>
                  <option value="Lainnya">Lainnya / UPT</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Estimasi Jumlah ASN / PNS (Opsional)
                </label>
                <input
                  type="number"
                  value={newOpdTotalPNS}
                  onChange={(e) => setNewOpdTotalPNS(e.target.value)}
                  placeholder="Contoh: 120"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingManual || !newOpdName.trim()}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  {isSavingManual ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Simpan ke Database</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL UBAH / EDIT OPD                                                   */}
      {/* ========================================================================= */}
      {showEditModal && editingOpd && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Ubah Perangkat Daerah (OPD)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perbarui nama atau detail unit kerja di master database
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEditModal(false);
                  setEditingOpd(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Info badge */}
            <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-mono">
                ID: <strong className="text-slate-800">{editingOpd.id}</strong>
              </span>
              <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                {respondentCountPerOpd[editingOpd.name] || 0} Responden Masuk
              </span>
            </div>

            <form onSubmit={handleSaveEditOpd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Nama Perangkat Daerah / OPD <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editOpdName}
                  onChange={(e) => setEditOpdName(e.target.value)}
                  placeholder="Nama resmi Perangkat Daerah..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Kategori OPD
                </label>
                <select
                  value={editOpdCategory}
                  onChange={(e) => setEditOpdCategory(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="Badan">Badan Daerah</option>
                  <option value="Dinas">Dinas Daerah</option>
                  <option value="Sekretariat">Sekretariat</option>
                  <option value="Inspektorat">Inspektorat</option>
                  <option value="Kecamatan">Kecamatan</option>
                  <option value="RSUD">RSUD</option>
                  <option value="Satuan">Satuan (Satpol PP)</option>
                  <option value="Lainnya">Lainnya / UPT</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Estimasi Jumlah ASN / PNS (Opsional)
                </label>
                <input
                  type="number"
                  value={editOpdTotalPNS}
                  onChange={(e) => setEditOpdTotalPNS(e.target.value)}
                  placeholder="Contoh: 120"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
                <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Perubahan nama akan otomatis tersimpan di Cloud Firestore & muncul di pilihan form kuisioner.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingOpd(null);
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editOpdName.trim()}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
