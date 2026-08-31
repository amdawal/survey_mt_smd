import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { 
  Users, 
  TrendingUp, 
  Building2, 
  Award, 
  AlertTriangle, 
  CheckCircle, 
  Filter, 
  HelpCircle,
  BarChart3,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';
import { SURVEY_QUESTIONS, SCALE_DEFINITIONS, getCategoryFromScore } from '../data/constants';
import { SurveyResponse, ScoreScale } from '../types';

interface DashboardOverviewProps {
  responses: SurveyResponse[];
  onSelectUnit: (unitName: string) => void;
  onNavigateToRecommendations: () => void;
  onNavigateToSheets?: () => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  responses,
  onSelectUnit,
  onNavigateToRecommendations,
  onNavigateToSheets,
}) => {
  const [selectedOPDFilter, setSelectedOPDFilter] = useState<string>('ALL');

  // Filter responses based on selected OPD
  const filteredResponses = useMemo(() => {
    if (selectedOPDFilter === 'ALL') return responses;
    return responses.filter(r => r.unitKerja === selectedOPDFilter);
  }, [responses, selectedOPDFilter]);

  // Unique OPDs list
  const uniqueOPDs = useMemo(() => {
    const set = new Set(responses.map(r => r.unitKerja));
    return Array.from(set).sort();
  }, [responses]);

  // Overall calculations
  const totalCount = filteredResponses.length;
  const overallAvgScore = useMemo(() => {
    if (totalCount === 0) return 0;
    const sum = filteredResponses.reduce((acc, curr) => acc + curr.averageScore, 0);
    return Number((sum / totalCount).toFixed(2));
  }, [filteredResponses, totalCount]);

  const indexPercentage = useMemo(() => {
    return Number(((overallAvgScore / 5) * 100).toFixed(1));
  }, [overallAvgScore]);

  const categoryInfo = getCategoryFromScore(overallAvgScore);

  // Per question stats
  const questionStats = useMemo(() => {
    return SURVEY_QUESTIONS.map(q => {
      if (totalCount === 0) {
        return {
          id: q.id,
          code: q.code,
          keyAspect: q.keyAspect,
          text: q.text,
          category: q.category,
          avg: 0,
          distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
        };
      }

      let sum = 0;
      const dist: { [key in ScoreScale]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      filteredResponses.forEach(r => {
        const val = r.answers[q.id] || 0;
        if (val >= 1 && val <= 5) {
          dist[val as ScoreScale]++;
          sum += val;
        }
      });

      const avg = Number((sum / totalCount).toFixed(2));
      return {
        id: q.id,
        code: q.code,
        keyAspect: q.keyAspect,
        text: q.text,
        category: q.category,
        avg,
        distribution: dist
      };
    });
  }, [filteredResponses, totalCount]);

  // Overall 1-5 distribution aggregate
  const overallScaleCounts = useMemo(() => {
    const counts: { [key in ScoreScale]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    filteredResponses.forEach(r => {
      Object.values(r.answers).forEach(val => {
        const numVal = Number(val);
        if (numVal >= 1 && numVal <= 5) {
          counts[numVal as ScoreScale]++;
        }
      });
    });
    const totalAnswers = Object.values(counts).reduce((a, b) => a + b, 0);
    return { counts, totalAnswers };
  }, [filteredResponses]);

  // Top 5 Unit Kerja by Average Score
  const top5Units = useMemo(() => {
    const map: { [unit: string]: { sum: number; count: number } } = {};
    responses.forEach(r => {
      if (!map[r.unitKerja]) map[r.unitKerja] = { sum: 0, count: 0 };
      map[r.unitKerja].sum += r.averageScore;
      map[r.unitKerja].count++;
    });

    const list = Object.keys(map).map(unit => ({
      name: unit,
      score: Number((map[unit].sum / map[unit].count).toFixed(2)),
      count: map[unit].count,
      pct: Math.min(100, Math.round((map[unit].sum / map[unit].count / 5) * 100))
    }));

    return list.sort((a, b) => b.score - a.score).slice(0, 5);
  }, [responses]);

  // Highest and lowest aspects
  const sortedQuestions = useMemo(() => {
    return [...questionStats].sort((a, b) => b.avg - a.avg);
  }, [questionStats]);

  const highestQuestion = sortedQuestions[0];
  const lowestQuestion = sortedQuestions[sortedQuestions.length - 1];

  // Category summary (Dasar, Talent Box, Penilaian, Pengembangan, Karier)
  const categoryGroups = useMemo(() => {
    const groups: { [cat: string]: { totalAvg: number; count: number } } = {};
    questionStats.forEach(q => {
      if (!groups[q.category]) groups[q.category] = { totalAvg: 0, count: 0 };
      groups[q.category].totalAvg += q.avg;
      groups[q.category].count++;
    });

    return Object.keys(groups).map(cat => ({
      category: cat,
      average: Number((groups[cat].totalAvg / groups[cat].count).toFixed(2))
    }));
  }, [questionStats]);

  // Respondent understanding distribution (Pie chart)
  const categoryDistribution = useMemo(() => {
    const dist: { [cat: string]: number } = {
      'Sangat Tinggi': 0,
      'Tinggi': 0,
      'Cukup': 0,
      'Rendah': 0,
      'Sangat Rendah': 0,
    };

    filteredResponses.forEach(r => {
      const cat = r.understandingCategory || 'Cukup';
      if (dist[cat] !== undefined) dist[cat]++;
      else dist['Cukup']++;
    });

    const colors: { [key: string]: string } = {
      'Sangat Tinggi': '#10B981',
      'Tinggi': '#3B82F6',
      'Cukup': '#F59E0B',
      'Rendah': '#F97316',
      'Sangat Rendah': '#EF4444',
    };

    return Object.keys(dist).map(name => ({
      name,
      value: dist[name],
      percentage: totalCount > 0 ? ((dist[name] / totalCount) * 100).toFixed(1) : '0',
      color: colors[name]
    }));
  }, [filteredResponses, totalCount]);

  // Radar data
  const radarData = useMemo(() => {
    return questionStats.map(q => ({
      aspect: `${q.code} (${q.keyAspect})`,
      fullAspect: q.text,
      score: q.avg,
      fullMark: 5
    }));
  }, [questionStats]);

  return (
    <div className="space-y-6">
      
      {/* Top Filter Bar Bento Tile */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Analitik Eksekutif
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Data Real-Time Pemerintah Kota Samarinda
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Dashboard Indeks Pemahaman Manajemen Talenta ASN
          </h2>
        </div>

        {/* OPD Filter Dropdown & Quick Sheet Action */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onNavigateToSheets && (
            <button
              onClick={onNavigateToSheets}
              className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Google Sheet Sync</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">Filter OPD:</span>
            <select
              value={selectedOPDFilter}
              onChange={(e) => setSelectedOPDFilter(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 max-w-[280px]"
            >
              <option value="ALL">Semua Perangkat Daerah ({responses.length} Responden)</option>
              {uniqueOPDs.map(opd => (
                <option key={opd} value={opd}>
                  {opd} ({responses.filter(r => r.unitKerja === opd).length})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* BENTO GRID: 4-Column Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Bento Tile 1 (1 col): Skor Indeks Pemahaman */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Indeks Pemahaman (IPMT)
              </p>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <h2 className="text-4xl font-black text-emerald-600 tracking-tight">
                {overallAvgScore}
                <span className="text-lg font-normal text-slate-400">/5.0</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Tingkat: <strong className="text-slate-800">{categoryInfo.level}</strong> ({indexPercentage}%)
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-emerald-700 bg-emerald-50 font-semibold px-2.5 py-1 rounded-md">
              ↑ 12% dari target awal
            </span>
            <span className="text-[10px] text-slate-400">12 Indikator</span>
          </div>
        </div>

        {/* Bento Tile 2 (2 cols): Distribusi Jawaban (Skala 1-5) */}
        <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Distribusi Jawaban (Skala 1-5)
              </h3>
              <p className="text-[11px] text-slate-500">
                Proporsi agregat seluruh butir penilaian kuisioner ({overallScaleCounts.totalAnswers} respons)
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
              Skala Likert
            </span>
          </div>

          {/* Visual Scale Bars */}
          <div className="flex items-end gap-3 h-28 my-2 pt-4">
            {SCALE_DEFINITIONS.map(s => {
              const count = overallScaleCounts.counts[s.value];
              const pct = overallScaleCounts.totalAnswers > 0
                ? Math.round((count / overallScaleCounts.totalAnswers) * 100)
                : 0;
              const barHeight = Math.max(12, pct);
              const isHigh = s.value >= 4;

              return (
                <div key={s.value} className="flex-1 flex flex-col items-center h-full justify-end group">
                  <div className="text-[10px] font-bold text-slate-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {count}
                  </div>
                  <div 
                    className={`w-full rounded-t-lg transition-all duration-300 relative ${
                      isHigh ? (s.value === 5 ? 'bg-emerald-600' : 'bg-emerald-400') : 'bg-slate-200 group-hover:bg-slate-300'
                    }`}
                    style={{ height: `${barHeight}%` }}
                  >
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-20 bg-white rounded-t-lg transition-opacity" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 mt-1">{pct}%</span>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between mt-1 text-[10px] font-bold text-slate-400 uppercase tracking-tighter px-0.5 border-t border-slate-100 pt-2">
            <span>Sangat Tidak</span>
            <span>Tidak Paham</span>
            <span>Cukup</span>
            <span>Paham</span>
            <span>Sangat Paham</span>
          </div>
        </div>

        {/* Bento Tile 3 (1 col, 2 rows in large): Dark Feature Card: Top 5 Unit Kerja */}
        <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-lg flex flex-col justify-between lg:row-span-2 border border-slate-800">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold opacity-90 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-400" />
                Top 5 Unit Kerja
              </h3>
              <span className="text-[10px] bg-slate-800 text-emerald-400 px-2 py-0.5 rounded-full font-bold border border-slate-700">
                Awareness
              </span>
            </div>

            <p className="text-[11px] text-slate-400 mb-4">
              Peringkat OPD dengan skor pemahaman talenta ASN tertinggi.
            </p>

            <div className="space-y-4">
              {top5Units.map((u, idx) => (
                <div key={u.name} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs items-center">
                    <span className="font-medium text-slate-200 truncate pr-2" title={u.name}>
                      {idx + 1}. {u.name.replace('Dinas', 'Dis').replace('Badan', 'Badan')}
                    </span>
                    <span className="font-bold text-emerald-400 shrink-0">{u.score}</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-emerald-400 h-full rounded-full transition-all duration-500" 
                      style={{ width: `${u.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800">
            <p className="text-[10px] opacity-50 uppercase font-bold tracking-widest">
              Total Responden
            </p>
            <div className="flex items-baseline justify-between mt-1">
              <p className="text-3xl font-black text-white">{totalCount} <span className="text-xs font-normal text-slate-400">ASN</span></p>
              <button 
                onClick={() => onSelectUnit('')}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                Detail OPD <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Bento Tile 4 (3 cols): Detail Pemahaman Per Indikator */}
        <div className="md:col-span-2 lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Detail Pemahaman Per Indikator Kuisioner
              </h3>
              <p className="text-xs text-slate-500">
                Skor 12 butir pertanyaan Manajemen Talenta Pemkot Samarinda (Skala 1.00 – 5.00)
              </p>
            </div>
            <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-medium self-start sm:self-auto">
              Urut Indikator P01 - P12
            </span>
          </div>

          <div className="space-y-2.5">
            {questionStats.map((q, idx) => {
              const isEven = idx % 2 === 0;
              const barWidth = Math.min(100, Math.round((q.avg / 5) * 100));
              const isGood = q.avg >= 3.8;
              const isLow = q.avg < 3.2;

              return (
                <div 
                  key={q.id}
                  className={`grid grid-cols-12 items-center gap-3 p-3 rounded-xl transition-colors ${
                    isEven ? 'bg-slate-50 border border-slate-100' : 'bg-white border border-transparent'
                  }`}
                >
                  <div className="col-span-1 text-center">
                    <span className="text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                      {q.code}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-6">
                    <div className="text-xs font-semibold text-slate-800 truncate" title={q.text}>
                      {q.keyAspect}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate hidden sm:block">
                      {q.text}
                    </div>
                  </div>

                  <div className="col-span-3 sm:col-span-3 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        isGood ? 'bg-emerald-500' : isLow ? 'bg-amber-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="col-span-2 text-right">
                    <span className="text-xs font-black text-slate-900">{q.avg}</span>
                    <span className="text-[10px] text-slate-400 font-normal"> /5.0</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* SECONDARY BENTO ROW: Radar 12 Dimensi + Sebaran Kategori Literasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Radar Chart (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" />
                Profil Radar 12 Dimensi Manajemen Talenta
              </h3>
              <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-medium">Skala 1 - 5</span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Visualisasi multidimensi memetakan aspek terkuat dan area yang memerlukan akselerasi pemahaman.
            </p>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis 
                  dataKey="aspect" 
                  tick={{ fill: '#334155', fontSize: 10, fontWeight: 600 }} 
                />
                <PolarRadiusAxis 
                  angle={90} 
                  domain={[0, 5]} 
                  tick={{ fill: '#64748B', fontSize: 9 }} 
                />
                <Radar
                  name="Skor Pemahaman"
                  dataKey="score"
                  stroke="#059669"
                  fill="#10B981"
                  fillOpacity={0.4}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} / 5.00`, 'Rata-rata Skor']}
                  contentStyle={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: '12px', fontSize: '12px', border: 'none' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-slate-100 text-center text-xs">
            {categoryGroups.map(grp => (
              <div key={grp.category} className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-500 block truncate">{grp.category}</span>
                <span className="text-xs font-black text-slate-800">{grp.average}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Donut Chart & Priority Intervention (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Priority Intervention Bento Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                Prioritas Intervensi BKPSDM
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>

            <div>
              <div className="text-sm font-bold text-slate-900">
                {lowestQuestion ? `${lowestQuestion.code} - ${lowestQuestion.keyAspect}` : '-'}
              </div>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                {lowestQuestion?.text}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs font-bold text-amber-700">
                  Skor: {lowestQuestion?.avg || 0} / 5.00
                </span>
                <span className="text-[10px] text-slate-400">• Perlu Sosialisasi Intensif</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">Rencana Tindak Lanjut</span>
              <button
                onClick={onNavigateToRecommendations}
                className="text-xs text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1 cursor-pointer"
              >
                Lihat Solusi BKPSDM <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Donut Chart Distribusi Responden */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-slate-800">
                Distribusi Kategori Literasi ASN
              </h3>
              <Users className="w-4 h-4 text-slate-400" />
            </div>

            <div className="h-[150px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: any, name: any, item: any) => [
                      `${val} ASN (${item.payload.percentage}%)`,
                      name
                    ]}
                    contentStyle={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: '10px', fontSize: '12px', border: 'none' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
              {categoryDistribution.map(item => (
                <div key={item.name} className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-600 truncate">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-800">{item.percentage}%</span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
