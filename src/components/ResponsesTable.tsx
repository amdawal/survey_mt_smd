import React, { useState, useMemo, useRef } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  Trash2, 
  Eye, 
  RotateCcw, 
  FileSpreadsheet, 
  User, 
  Building, 
  Calendar,
  X,
  CheckCircle2,
  AlertCircle,
  FileText,
  Upload,
  RefreshCw,
  Database
} from 'lucide-react';
import { SURVEY_QUESTIONS, SCALE_DEFINITIONS, getCategoryFromScore } from '../data/constants';
import { SurveyResponse, ScoreScale } from '../types';
import { exportToExcelFile, exportToCSVFile, parseSurveyResponsesFile } from '../services/storageService';
import { batchSaveResponsesToFirestore } from '../services/firebaseService';

interface ResponsesTableProps {
  responses: SurveyResponse[];
  onDeleteResponse: (id: string) => void;
  onResetSampleData: () => void;
  onClearAll: () => void;
  onRefreshCloud?: () => void;
  onImportResponses?: (newResponses: SurveyResponse[]) => void;
  isCloudLoading?: boolean;
}

export const ResponsesTable: React.FC<ResponsesTableProps> = ({
  responses,
  onDeleteResponse,
  onResetSampleData,
  onClearAll,
  onRefreshCloud,
  onImportResponses,
  isCloudLoading = false,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOPDFilter, setSelectedOPDFilter] = useState<string>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [activeModalResponse, setActiveModalResponse] = useState<SurveyResponse | null>(null);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 12;

  // Unique OPDs
  const uniqueOPDs = useMemo(() => {
    const set = new Set(responses.map(r => r.unitKerja));
    return Array.from(set).sort();
  }, [responses]);

  // Filtered responses
  const filteredResponses = useMemo(() => {
    return responses.filter(r => {
      // Search
      const matchesSearch = 
        !searchQuery.trim() ||
        (r.nama && r.nama.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.nip && r.nip.includes(searchQuery)) ||
        (r.unitKerja && r.unitKerja.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.jabatan && r.jabatan.toLowerCase().includes(searchQuery.toLowerCase()));

      // OPD filter
      const matchesOPD = selectedOPDFilter === 'ALL' || r.unitKerja === selectedOPDFilter;

      // Category filter
      const matchesCategory = selectedCategoryFilter === 'ALL' || r.understandingCategory === selectedCategoryFilter;

      return matchesSearch && matchesOPD && matchesCategory;
    });
  }, [responses, searchQuery, selectedOPDFilter, selectedCategoryFilter]);

  // Paginated
  const totalPages = Math.max(1, Math.ceil(filteredResponses.length / itemsPerPage));
  const paginatedResponses = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredResponses.slice(start, start + itemsPerPage);
  }, [filteredResponses, currentPage, itemsPerPage]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus('Membaca dan memproses file...');
    try {
      const res = await parseSurveyResponsesFile(file);
      if (res.success && res.data.length > 0) {
        setImportStatus(`Menyimpan ${res.data.length} respon ke Cloud Database...`);
        await batchSaveResponsesToFirestore(res.data);
        if (onImportResponses) {
          onImportResponses(res.data);
        }
        setShowImportModal(false);
        setImportStatus(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        alert(res.error || 'Tidak ada baris data respon valid yang ditemukan dalam file.');
        setImportStatus(null);
      }
    } catch (err: unknown) {
      alert(`Gagal impor: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`);
      setImportStatus(null);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header & Export Bento Tile */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <Database className="w-3 h-3 text-emerald-600" />
              Database Real Survei ASN
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {responses.length} Total Respon Real
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Data Hasil Survei ASN Pemkot Samarinda
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sinkron langsung dengan database Firestore (Vercel <span className="font-semibold text-emerald-700">surveymtsmd.vercel.app</span> & AI Studio)
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {onRefreshCloud && (
            <button
              onClick={onRefreshCloud}
              disabled={isCloudLoading}
              title="Tarik & Sinkronkan Data Real Terbaru dari Cloud Database Firestore"
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCloudLoading ? 'animate-spin' : ''}`} />
              <span>{isCloudLoading ? 'Menyinkronkan...' : 'Tarik Data Cloud'}</span>
            </button>
          )}

          <button
            onClick={() => setShowImportModal(true)}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Impor File (.xlsx/.json)</span>
          </button>

          <button
            onClick={() => exportToExcelFile(responses)}
            disabled={responses.length === 0}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel</span>
          </button>

          <button
            onClick={() => exportToCSVFile(responses)}
            disabled={responses.length === 0}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 active:scale-95 disabled:opacity-40 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>

          <button
            onClick={() => {
              if (window.confirm('Apakah Anda yakin ingin menghapus SELURUH data responden survei? Tindakan ini akan mengosongkan database dan dashboard.')) {
                onClearAll();
              }
            }}
            disabled={responses.length === 0}
            title="Kosongkan seluruh data survei"
            className="px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 disabled:opacity-30 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Kosongkan</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bento Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama, NIP, jabatan, OPD..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>OPD:</span>
          </div>
          <select
            value={selectedOPDFilter}
            onChange={(e) => {
              setSelectedOPDFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 max-w-[200px]"
          >
            <option value="ALL">Semua Perangkat Daerah</option>
            {uniqueOPDs.map(opd => (
              <option key={opd} value={opd}>{opd}</option>
            ))}
          </select>

          <select
            value={selectedCategoryFilter}
            onChange={(e) => {
              setSelectedCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="Sangat Tinggi">Sangat Tinggi</option>
            <option value="Tinggi">Tinggi</option>
            <option value="Cukup">Cukup</option>
            <option value="Rendah">Rendah</option>
            <option value="Sangat Rendah">Sangat Rendah</option>
          </select>
        </div>
      </div>

      {/* Bento Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredResponses.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-emerald-100">
              <Database className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">
              {responses.length === 0 ? 'Belum Ada Data Survei Real' : 'Tidak Ada Data yang Cocok dengan Filter'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5 leading-relaxed">
              {responses.length === 0
                ? 'Data survei real yang diisi ASN melalui link surveymtsmd.vercel.app atau formulir kuisioner akan otomatis muncul di sini. Anda juga dapat menarik data dari cloud atau mengimpor file Excel/JSON.'
                : 'Coba ubah kata kunci pencarian atau reset pilihan filter Perangkat Daerah.'}
            </p>
            {responses.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {onRefreshCloud && (
                  <button
                    onClick={onRefreshCloud}
                    disabled={isCloudLoading}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCloudLoading ? 'animate-spin' : ''}`} />
                    <span>Tarik Data Real dari Cloud</span>
                  </button>
                )}
                <button
                  onClick={() => setShowImportModal(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Impor File Hasil Survei</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3.5 w-12 text-center">No</th>
                  <th className="p-3.5">Nama & Identitas ASN</th>
                  <th className="p-3.5">Unit Kerja / OPD</th>
                  <th className="p-3.5">Jabatan</th>
                  <th className="p-3.5 w-24 text-center">Rata-rata</th>
                  <th className="p-3.5 w-28 text-center">Kategori</th>
                  <th className="p-3.5 w-28 text-center">Waktu</th>
                  <th className="p-3.5 w-24 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedResponses.map((r, index) => {
                  const catInfo = getCategoryFromScore(r.averageScore);
                  const globalIdx = (currentPage - 1) * itemsPerPage + index + 1;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-3.5 text-center font-bold text-slate-400">
                        {globalIdx}
                      </td>
                      
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{r.nama || 'Anonim'}</div>
                        {r.nip && (
                          <div className="text-[10px] text-slate-400 font-mono">NIP: {r.nip}</div>
                        )}
                      </td>

                      <td className="p-3.5 max-w-[220px]">
                        <div className="font-semibold text-slate-800 line-clamp-1" title={r.unitKerja}>
                          {r.unitKerja}
                        </div>
                      </td>

                      <td className="p-3.5">
                        <div className="text-slate-800">{r.jabatan || '-'}</div>
                        {r.jenjangJabatan && (
                          <span className="inline-block mt-0.5 text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded">
                            {r.jenjangJabatan}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-center">
                        <span className="font-black text-sm text-slate-900">{r.averageScore}</span>
                        <span className="text-[10px] text-slate-400 block">/ 5.00</span>
                      </td>

                      <td className="p-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${catInfo.badgeColor}`}>
                          {r.understandingCategory}
                        </span>
                      </td>

                      <td className="p-3.5 text-center text-slate-500 text-[11px]">
                        {new Date(r.submittedAt).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>

                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setActiveModalResponse(r)}
                            title="Lihat Detail Respon 15 Pertanyaan"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Hapus data survei dari "${r.nama || r.id}"?`)) {
                                onDeleteResponse(r.id);
                              }
                            }}
                            title="Hapus Data"
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {filteredResponses.length > itemsPerPage && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Menampilkan <strong className="text-slate-800">{paginatedResponses.length}</strong> dari{' '}
              <strong className="text-slate-800">{filteredResponses.length}</strong> data terfilter
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium disabled:opacity-40 hover:bg-slate-50 transition cursor-pointer"
              >
                Sebelumnya
              </button>
              <span className="text-xs font-semibold text-slate-700">
                Halaman {currentPage} dari {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium disabled:opacity-40 hover:bg-slate-50 transition cursor-pointer"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Impor File */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Impor Data Respon Survei</h3>
                  <p className="text-[11px] text-slate-500">Mendukung format Excel (.xlsx), CSV, atau JSON</p>
                </div>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-4 border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl text-center bg-slate-50 transition cursor-pointer"
                   onClick={() => fileInputRef.current?.click()}>
                <FileSpreadsheet className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-800 mb-1">Klik untuk Memilih File</p>
                <p className="text-[10px] text-slate-500">Format: .xlsx, .xls, .csv, atau .json</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              {importStatus && (
                <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl text-xs flex items-center gap-2 font-medium">
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>{importStatus}</span>
                </div>
              )}

              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1">
                <p className="font-semibold text-slate-700">Panduan Impor:</p>
                <p>• Data yang diimpor akan otomatis disinkronkan ke Cloud Firestore database.</p>
                <p>• Kolom yang dikenali: Nama ASN, NIP, Unit Kerja / OPD, Jabatan, Jenjang Jabatan, Pertanyaan P1-P15.</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowImportModal(false)}
                  disabled={isImporting}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Response Detail Modal */}
      {activeModalResponse && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 animate-fade-in overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Detail Respon: {activeModalResponse.nama || 'Responden Anonim'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeModalResponse.unitKerja} • {activeModalResponse.jabatan || '-'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveModalResponse(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Score summary bar */}
              <div className="bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-wider">
                    Rata-rata Skor Pemahaman
                  </span>
                  <div className="text-2xl font-black">{activeModalResponse.averageScore} <span className="text-xs font-normal text-slate-400">/ 5.00</span></div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryFromScore(activeModalResponse.averageScore).badgeColor}`}>
                  {activeModalResponse.understandingCategory}
                </div>
              </div>

              {/* 15 Question Answers */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Jawaban Butir Pertanyaan:
                </h4>
                {SURVEY_QUESTIONS.map(q => {
                  const val = activeModalResponse.answers[q.id] || 0;
                  const scaleDef = SCALE_DEFINITIONS.find(s => s.value === val);

                  return (
                    <div key={q.id} className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs">
                      <div className="flex-1">
                        <span className="font-bold text-slate-800 mr-1.5">{q.code}.</span>
                        <span className="text-slate-700 font-medium">{q.text}</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">{q.keyAspect}</span>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        <span 
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white shadow-2xs"
                          style={{ backgroundColor: scaleDef?.color || '#64748B' }}
                        >
                          Skor {val} : {scaleDef?.label || '-'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Saran */}
              {activeModalResponse.saranMasukan && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                  <span className="font-bold text-slate-700 block mb-1">Masukan & Saran untuk BKPSDM:</span>
                  <p className="text-slate-600 italic">"{activeModalResponse.saranMasukan}"</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setActiveModalResponse(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
