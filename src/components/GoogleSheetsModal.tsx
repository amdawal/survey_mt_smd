import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  Copy, 
  Check, 
  ExternalLink, 
  Download, 
  RefreshCw, 
  ShieldCheck, 
  AlertCircle,
  Link2,
  UploadCloud,
  HelpCircle,
  CheckCircle2,
  Info
} from 'lucide-react';
import { SheetConfig, SurveyResponse } from '../types';
import { 
  getStoredSheetConfig, 
  saveSheetConfig, 
  SAMPLE_GOOGLE_APPS_SCRIPT,
  sendToGoogleSheetWebhook,
  sendBulkToGoogleSheet,
  exportToExcelFile,
  exportToCSVFile
} from '../services/storageService';

interface GoogleSheetsModalProps {
  responses: SurveyResponse[];
  onConfigUpdated: (config: SheetConfig) => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  responses,
  onConfigUpdated,
}) => {
  const [config, setConfig] = useState<SheetConfig>(getStoredSheetConfig());
  const [webhookInput, setWebhookInput] = useState<string>(config.webhookUrl || '');
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isBulkSyncing, setIsBulkSyncing] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; isBulk?: boolean } | null>(null);

  const handleCopyScript = () => {
    navigator.clipboard.writeText(SAMPLE_GOOGLE_APPS_SCRIPT);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleSaveConnection = () => {
    const trimmed = webhookInput.trim();
    const isConn = Boolean(trimmed.startsWith('https://script.google.com'));
    const newConfig: SheetConfig = {
      ...config,
      webhookUrl: trimmed,
      isConnected: isConn,
      lastSyncedAt: new Date().toISOString(),
    };
    saveSheetConfig(newConfig);
    setConfig(newConfig);
    onConfigUpdated(newConfig);
    setTestResult({
      success: isConn,
      message: isConn 
        ? 'Konfigurasi Google Sheet Webhook berhasil disimpan!' 
        : 'Pastikan format URL berawalan https://script.google.com',
    });
  };

  const handleTestConnection = async () => {
    if (!webhookInput.trim()) {
      setTestResult({ success: false, message: 'Masukkan URL Web App Google Apps Script terlebih dahulu.' });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      const testItem = responses[0] || {
        id: 'test-sync-' + Date.now().toString().slice(-4),
        submittedAt: new Date().toISOString(),
        unitKerja: 'BKPSDM Kota Samarinda (Uji Coba)',
        nama: 'Admin Uji Coba Webhook',
        nip: '198501012010011001',
        jabatan: 'Pranata Komputer Ahli Muda',
        jenjangJabatan: 'Fungsional',
        answers: { q1: 5, q2: 5, q3: 5, q4: 5, q5: 5, q6: 5, q7: 5, q8: 5, q9: 5, q10: 5, q11: 5, q12: 5 },
        totalScore: 60,
        averageScore: 5.0,
        understandingCategory: 'Sangat Tinggi',
        saranMasukan: 'Uji coba koneksi data berhasil dikirim dari aplikasi.'
      };

      await sendToGoogleSheetWebhook(testItem, webhookInput.trim());
      
      const newConfig: SheetConfig = {
        ...config,
        webhookUrl: webhookInput.trim(),
        isConnected: true,
        lastSyncedAt: new Date().toISOString(),
      };
      saveSheetConfig(newConfig);
      setConfig(newConfig);
      onConfigUpdated(newConfig);

      setTestResult({
        success: true,
        message: 'Data uji coba terkirim! Silakan buka Google Sheet Anda dan periksa baris baru atau header yang telah terbentuk.'
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Gagal mengirim: ${err?.message || 'Pastikan URL Apps Script benar dan di-deploy dengan akses "Anyone"'}`
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleBulkSync = async () => {
    if (!webhookInput.trim()) {
      setTestResult({ success: false, message: 'Masukkan URL Web App terlebih dahulu.' });
      return;
    }

    setIsBulkSyncing(true);
    setTestResult(null);

    try {
      const res = await sendBulkToGoogleSheet(responses, webhookInput.trim());
      if (res.success) {
        setTestResult({
          success: true,
          isBulk: true,
          message: `Berhasil mengirim ${responses.length} baris data ke Google Sheet Anda!`
        });
      } else {
        setTestResult({
          success: false,
          message: `Gagal bulk sync: ${res.error}`
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Gagal bulk sync: ${err?.message}`
      });
    } finally {
      setIsBulkSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner Bento Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Integrasi Google Sheets
            </span>
            {config.isConnected ? (
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Webhook Aktif
              </span>
            ) : (
              <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Belum Terhubung Webhook
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Koneksi Database Google Sheets & Ekspor Data
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
            Setiap jawaban survei yang diisi oleh ASN akan langsung tersimpan secara otomatis dan real-time ke spreadsheet Google Anda.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => exportToExcelFile(responses)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* 2 Main Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Webhook Setup Form (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1">
              <Link2 className="w-4 h-4 text-emerald-600" />
              Hubungkan Google Sheet via Webhook URL
            </h3>
            <p className="text-xs text-slate-500">
              Masukkan Web App URL yang dihasilkan dari Google Apps Script spreadsheet Anda.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Google Apps Script Web App URL (berakhiran /exec):
            </label>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={webhookInput}
              onChange={(e) => setWebhookInput(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          </div>

          {testResult && (
            <div className={`p-4 rounded-xl text-xs space-y-1.5 ${
              testResult.success 
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' 
                : 'bg-red-50 text-red-900 border border-red-200'
            }`}>
              <div className="flex items-start gap-2 font-semibold">
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              onClick={handleSaveConnection}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
            >
              Simpan URL Webhook
            </button>

            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>{isTesting ? 'Mengirim Data Uji...' : 'Uji Kirim 1 Baris'}</span>
            </button>

            <button
              onClick={handleBulkSync}
              disabled={isBulkSyncing}
              className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-xl transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              title="Kirim semua data lokal yang ada saat ini ke Google Sheet"
            >
              <UploadCloud className={`w-3.5 h-3.5 ${isBulkSyncing ? 'animate-spin' : ''}`} />
              <span>{isBulkSyncing ? 'Mengimpor...' : `Kirim Semua Data (${responses.length} Responden)`}</span>
            </button>

            {webhookInput.trim().startsWith('https://script.google.com') && (
              <a
                href={webhookInput.trim()}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium transition flex items-center gap-1"
                title="Buka URL Web App di tab baru untuk memverifikasi respon server"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Cek Respon URL</span>
              </a>
            )}
          </div>

          {/* Critical Troubleshooting Guide */}
          <div className="pt-4 border-t border-slate-100 bg-amber-50/50 p-4 rounded-xl border border-amber-200/70 space-y-2">
            <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              Mengapa Data Belum Masuk ke Google Sheet? (3 Hal Penting):
            </h4>
            <ul className="text-[11px] text-amber-900/90 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                <strong>Wajib "Anyone" (Siapa saja)</strong>: Saat klik <em>Deploy</em> &gt; <em>New deployment</em>, pastikan opsi <strong>Who has access</strong> dipilih <strong>Anyone</strong> (bukan "Only myself").
              </li>
              <li>
                <strong>Jika Mengubah / Memperbarui Kode</strong>: Di Apps Script, Anda <strong>wajib</strong> klik <strong>Deploy</strong> &gt; <strong>Manage deployments</strong> &gt; Ikon Pensil (Edit) &gt; pilih Version <strong>New version</strong> &gt; klik <strong>Deploy</strong>. Jika tidak, Google tetap menjalankan versi lama yang kosong.
              </li>
              <li>
                <strong>Cek Sheet Aktif</strong>: Pastikan Anda membuka tab spreadsheet yang sama di Google Sheets. Buka tab pertama (*Sheet1*).
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Code Snippet Bento Card (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 text-slate-200 rounded-2xl p-6 shadow-lg border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-slate-800 px-2.5 py-1 rounded-md border border-slate-700">
                Code.gs (Google Apps Script Terbaru)
              </span>
              <button
                onClick={handleCopyScript}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? 'Tersalin!' : 'Salin Kode'}</span>
              </button>
            </div>

            <div className="bg-slate-950 rounded-xl p-3.5 font-mono text-[10px] text-slate-300 max-h-[380px] overflow-y-auto border border-slate-800 leading-relaxed scrollbar-thin">
              <pre>{SAMPLE_GOOGLE_APPS_SCRIPT}</pre>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Skrip ini mendukung auto-header, locking anti-bentrok, dan bulk sync data.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
