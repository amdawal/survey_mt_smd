import React, { useMemo } from 'react';
import { 
  Sparkles, 
  Target, 
  BookOpen, 
  MessageSquare, 
  Users, 
  CheckCircle2, 
  Lightbulb,
  Building,
  ArrowRight,
  ShieldCheck,
  Zap,
  CalendarCheck,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { SURVEY_QUESTIONS, getCategoryFromScore } from '../data/constants';
import { SurveyResponse } from '../types';

interface StrategicRecommendationsProps {
  responses: SurveyResponse[];
  onNavigateToUnits: () => void;
}

export const StrategicRecommendations: React.FC<StrategicRecommendationsProps> = ({
  responses,
  onNavigateToUnits,
}) => {
  const totalCount = responses.length;

  // Calculate question averages
  const questionAverages = useMemo(() => {
    return SURVEY_QUESTIONS.map(q => {
      const sum = responses.reduce((acc, curr) => acc + (curr.answers[q.id] || 0), 0);
      const avg = totalCount > 0 ? Number((sum / totalCount).toFixed(2)) : 0;
      return {
        ...q,
        avg
      };
    });
  }, [responses, totalCount]);

  // Sort lowest to highest to identify key gaps
  const sortedGaps = useMemo(() => {
    return [...questionAverages].sort((a, b) => a.avg - b.avg);
  }, [questionAverages]);

  const topGaps = sortedGaps.slice(0, 4);

  // Overall index
  const overallAvg = useMemo(() => {
    if (totalCount === 0) return 0;
    const sum = responses.reduce((acc, curr) => acc + curr.averageScore, 0);
    return Number((sum / totalCount).toFixed(2));
  }, [responses, totalCount]);

  const overallCat = getCategoryFromScore(overallAvg);

  return (
    <div className="space-y-6">
      
      {/* Header Bento Dark Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-800 relative overflow-hidden flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Policy Brief & Action Plan
            </span>
            <span className="text-xs text-slate-400">
              BKPSDM Kota Samarinda
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">
            Rekomendasi Intervensi Manajemen Talenta ASN
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Berdasarkan survei <strong>{totalCount} ASN</strong> di lingkungan Pemkot Samarinda dengan Indeks Pemahaman <strong>{overallAvg} / 5.00 ({overallCat.level})</strong>, berikut peta gap prioritas dan rencana aksi kebijakan.
          </p>
        </div>

        {/* Quick Bento Metric Box */}
        <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-4 shrink-0 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Gap Prioritas</div>
            <div className="text-xl font-bold text-emerald-400">4 Indikator Kunci</div>
            <div className="text-[11px] text-slate-400">Aksi Semester I 2026</div>
          </div>
        </div>
      </div>

      {/* Top 4 Priority Gaps Bento Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Target className="w-4 h-4 text-amber-500" />
            4 Area Gap Pemahaman Terendah (Fokus Akselerasi)
          </h3>
          <span className="text-xs text-slate-400 font-medium">Diurutkan dari skor terendah</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {topGaps.map((item, index) => {
            const barWidth = Math.min(100, Math.round((item.avg / 5) * 100));
            return (
              <div 
                key={item.id} 
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-700 font-bold text-xs flex items-center justify-center border border-amber-200">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      Skor: {item.avg} / 5.0
                    </span>
                  </div>

                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {item.code} • {item.keyAspect}
                  </h4>
                  <p className="text-xs font-semibold text-slate-800 leading-snug">
                    "{item.text}"
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Literasi: {barWidth}%</span>
                    <span>{item.category}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-amber-500 h-full rounded-full" 
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Plan Bento Matrix (4 Strategic Pillars) */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-600" />
          4 Pilar Program Intervensi Strategis BKPSDM Kota Samarinda
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          
          {/* Pillar 1: Transparansi Hasil & Feedback 9-Box */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    1. Transparansi Hasil Pemetaan 9-Box & Dialog Feedback Kinerja
                  </h4>
                  <span className="text-[10px] text-emerald-700 font-semibold">Fokus: Butir P03 & P07</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                Banyak ASN belum mengetahui letak kotak talentanya atau belum menerima umpan balik hasil penilaian kompetensi. Rekomendasi tindakan:
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Membuka fitur visualisasi kotak 9-Box personal pada portal SIMPEG/SIMATA Samarinda.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Mewajibkan Pejabat Penilai Kinerja melakukan sesi dialog kinerja 2 arah pasca pemetaan talenta.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Pillar 2: Workshop & Pendampingan IDP */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    2. Bimbingan Teknis Pembuatan Individual Development Plan (IDP)
                  </h4>
                  <span className="text-[10px] text-blue-700 font-semibold">Fokus: Butir P06 & P08</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                ASN membutuhkan panduan operasional untuk menutup gap kompetensi personal dan memenuhi hak minimal 20 JP per tahun:
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Menyediakan template terstandar IDP terintegrasi dengan rencana pelatihan Puslatbang KDOD LAN / BPSDM.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Mengadakan workshop penyusunan rencana pengembangan mandiri bagi pejabat fungsional dan pelaksana.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Pillar 3: Penguatan Helpdesk & Kanal Konsultasi */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    3. Kanal Konsultasi Aktif & Helpdesk Manajemen Talenta
                  </h4>
                  <span className="text-[10px] text-indigo-700 font-semibold">Fokus: Butir P11</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                Memastikan ASN mengetahui kemana harus berkonsultasi mengenai hasil asesmen, pola karier, dan pengembangan kapasitas:
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Mempublikasikan nomor Hotline WhatsApp Helpdesk Talenta BKPSDM di seluruh grup kepegawaian.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Menerbitkan Booklet FAQ (Tanya Jawab Seputar Manajemen Talenta) dalam format digital interaktif.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Pillar 4: Roadshow Edukasi Khusus OPD Prioritas */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Building className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    4. Roadshow Edukasi ke OPD Tingkat Literasi Rendah
                  </h4>
                  <span className="text-[10px] text-amber-700 font-semibold">Fokus: 10 Kecamatan & Dinas Teknis</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                Mengurangi disparitas pemahaman dengan kunjungan tatap muka langsung ke unit kewilayahan dan operasional:
              </p>
              <ul className="space-y-2 text-xs text-slate-700 mb-3">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Roadshow sosialisasi tatap muka ke Kantor Kecamatan se-Kota Samarinda.</span>
                </li>
              </ul>
            </div>

            <button 
              onClick={onNavigateToUnits}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-bold inline-flex items-center gap-1.5 pt-2 border-t border-slate-100 cursor-pointer"
            >
              <span>Lihat daftar peringkat OPD untuk prioritas kunjungan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      </div>

    </div>
  );
};
