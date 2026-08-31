import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend
} from 'recharts';
import { 
  Building2, 
  Trophy, 
  Search, 
  SlidersHorizontal, 
  TrendingUp, 
  TrendingDown, 
  CheckCircle2, 
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
  Award
} from 'lucide-react';
import { SURVEY_QUESTIONS, SAMARINDA_OPD_LIST, getCategoryFromScore } from '../data/constants';
import { SurveyResponse, UnitKerjaStats, ScoreScale } from '../types';

interface UnitAnalysisProps {
  responses: SurveyResponse[];
  onSelectUnitToFilter?: (unitName: string) => void;
}

export const UnitAnalysis: React.FC<UnitAnalysisProps> = ({
  responses,
}) => {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedUnitDetail, setSelectedUnitDetail] = useState<string>('');
  const [sortBy, setSortBy] = useState<'score_desc' | 'score_asc' | 'resp_desc' | 'name_asc'>('score_desc');

  // Compute City Average for benchmark
  const cityAverage = useMemo(() => {
    if (responses.length === 0) return 0;
    const sum = responses.reduce((acc, curr) => acc + curr.averageScore, 0);
    return Number((sum / responses.length).toFixed(2));
  }, [responses]);

  // Compute stats for every unique OPD with responses
  const unitStatsList = useMemo<UnitKerjaStats[]>(() => {
    const map: { [unit: string]: SurveyResponse[] } = {};
    responses.forEach(r => {
      if (!map[r.unitKerja]) map[r.unitKerja] = [];
      map[r.unitKerja].push(r);
    });

    const results: UnitKerjaStats[] = [];

    Object.keys(map).forEach(unitName => {
      const list = map[unitName];
      const count = list.length;
      if (count === 0) return;

      const sumScore = list.reduce((acc, curr) => acc + curr.averageScore, 0);
      const avgScore = Number((sumScore / count).toFixed(2));
      const categoryInfo = getCategoryFromScore(avgScore);

      // Question averages for this unit
      const qAverages: { [qId: string]: number } = {};
      const scoreDist: { [key in ScoreScale]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      SURVEY_QUESTIONS.forEach(q => {
        let qSum = 0;
        list.forEach(r => {
          const val = r.answers[q.id] || 0;
          qSum += val;
          if (val >= 1 && val <= 5) scoreDist[val as ScoreScale]++;
        });
        qAverages[q.id] = Number((qSum / count).toFixed(2));
      });

      // Find highest & lowest aspect
      let highest = { questionText: SURVEY_QUESTIONS[0].text, score: qAverages[SURVEY_QUESTIONS[0].id] || 0 };
      let lowest = { questionText: SURVEY_QUESTIONS[0].text, score: qAverages[SURVEY_QUESTIONS[0].id] || 5 };

      SURVEY_QUESTIONS.forEach(q => {
        const s = qAverages[q.id] || 0;
        if (s > highest.score) highest = { questionText: `${q.code}: ${q.keyAspect}`, score: s };
        if (s < lowest.score) lowest = { questionText: `${q.code}: ${q.keyAspect}`, score: s };
      });

      // Find OPD category from constants
      const foundOpd = SAMARINDA_OPD_LIST.find(o => o.name.toLowerCase() === unitName.toLowerCase());
      const cat = foundOpd ? foundOpd.category : (unitName.includes('Kecamatan') ? 'Kecamatan' : 'Lainnya');

      results.push({
        unitName,
        category: cat,
        totalRespondents: count,
        averageScore: avgScore,
        indexPercentage: Number(((avgScore / 5) * 100).toFixed(1)),
        categoryLevel: categoryInfo.level,
        questionAverages: qAverages,
        scoreDistribution: scoreDist,
        highestAspect: highest,
        lowestAspect: lowest,
      });
    });

    return results;
  }, [responses]);

  // Set default selected unit for detail if not yet set
  const currentActiveUnitName = useMemo(() => {
    if (selectedUnitDetail && unitStatsList.some(u => u.unitName === selectedUnitDetail)) {
      return selectedUnitDetail;
    }
    return unitStatsList.length > 0 ? unitStatsList[0].unitName : '';
  }, [selectedUnitDetail, unitStatsList]);

  // Filtered and sorted unit stats
  const filteredUnitStats = useMemo(() => {
    let list = [...unitStatsList];

    if (selectedCategoryFilter !== 'ALL') {
      list = list.filter(u => u.category === selectedCategoryFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(u => u.unitName.toLowerCase().includes(q));
    }

    switch (sortBy) {
      case 'score_desc':
        list.sort((a, b) => b.averageScore - a.averageScore);
        break;
      case 'score_asc':
        list.sort((a, b) => a.averageScore - b.averageScore);
        break;
      case 'resp_desc':
        list.sort((a, b) => b.totalRespondents - a.totalRespondents);
        break;
      case 'name_asc':
        list.sort((a, b) => a.unitName.localeCompare(b.unitName));
        break;
    }

    return list;
  }, [unitStatsList, selectedCategoryFilter, searchQuery, sortBy]);

  // Data for the active selected unit detail
  const activeUnitData = useMemo(() => {
    return unitStatsList.find(u => u.unitName === currentActiveUnitName) || null;
  }, [unitStatsList, currentActiveUnitName]);

  // Radar comparison data (Selected OPD vs City Average)
  const comparisonRadarData = useMemo(() => {
    if (!activeUnitData) return [];

    // City wide question averages
    const cityQAverages: { [qId: string]: number } = {};
    SURVEY_QUESTIONS.forEach(q => {
      const sum = responses.reduce((acc, curr) => acc + (curr.answers[q.id] || 0), 0);
      cityQAverages[q.id] = responses.length > 0 ? Number((sum / responses.length).toFixed(2)) : 0;
    });

    return SURVEY_QUESTIONS.map(q => ({
      aspect: q.code,
      name: q.keyAspect,
      unitScore: activeUnitData.questionAverages[q.id] || 0,
      cityScore: cityQAverages[q.id] || 0,
      fullMark: 5,
    }));
  }, [activeUnitData, responses]);

  // Chart data for top 10 OPDs
  const topOPDChartData = useMemo(() => {
    const sorted = [...unitStatsList].sort((a, b) => b.averageScore - a.averageScore).slice(0, 10);
    return sorted.map(u => ({
      name: u.unitName.replace(/\s*\([^)]*\)/g, '').slice(0, 20),
      fullName: u.unitName,
      score: u.averageScore,
      respondents: u.totalRespondents,
    }));
  }, [unitStatsList]);

  return (
    <div className="space-y-6">
      
      {/* Top Banner Bento Filter Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Analisis Komparasi OPD
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {unitStatsList.length} Unit Kerja Terpetakan
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Pemetaan & Peringkat Pemahaman Perangkat Daerah
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Baseline Rata-rata Pemkot Samarinda: <strong className="text-emerald-700">{cityAverage} / 5.00</strong>
          </p>
        </div>

        {/* Search & Category filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari OPD / Unit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-44 sm:w-52"
            />
          </div>

          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">Semua Kategori OPD</option>
            <option value="Badan">Badan Daerah</option>
            <option value="Dinas">Dinas Daerah</option>
            <option value="Kecamatan">Kecamatan</option>
            <option value="Sekretariat">Sekretariat / Setda</option>
            <option value="Inspektorat">Inspektorat</option>
          </select>
        </div>
      </div>

      {/* Top 10 OPD Bar Chart Bento Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              10 Perangkat Daerah dengan Skor Pemahaman Tertinggi
            </h3>
            <p className="text-xs text-slate-500">
              Perbandingan skor rata-rata (skala 1 - 5) dari perangkat daerah teratas di Samarinda
            </p>
          </div>
          <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-medium hidden sm:inline">
            Baseline: {cityAverage} / 5.00
          </span>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topOPDChartData}
              margin={{ top: 10, right: 20, left: 0, bottom: 25 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
              <XAxis 
                dataKey="name" 
                tick={{ fontSize: 10, fill: '#475569', fontWeight: 500 }} 
                angle={-15}
                textAnchor="end"
                interval={0}
              />
              <YAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 11 }} />
              <Tooltip 
                formatter={(value: any, name: any, item: any) => [
                  `${value} / 5.00 (${item.payload.respondents} ASN)`,
                  item.payload.fullName
                ]}
                contentStyle={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: '10px', fontSize: '12px', border: 'none' }}
              />
              <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                {topOPDChartData.map((entry, index) => (
                  <Cell 
                    key={`cell-top-${index}`} 
                    fill={index === 0 ? '#10B981' : index < 3 ? '#059669' : '#3B82F6'} 
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two Column Bento Grid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: All OPD Ranking Table (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800">
                Peringkat Unit Kerja ({filteredUnitStats.length})
              </h3>
              
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Urut:</span>
                <select
                  value={sortBy}
                  onChange={(e: any) => setSortBy(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                >
                  <option value="score_desc">Skor Tertinggi</option>
                  <option value="score_asc">Skor Terendah</option>
                  <option value="resp_desc">Responden Terbanyak</option>
                  <option value="name_asc">Nama OPD (A-Z)</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[440px] overflow-y-auto border border-slate-200 rounded-xl scrollbar-thin">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="p-3 w-10 text-center">No</th>
                    <th className="p-3">Perangkat Daerah (OPD)</th>
                    <th className="p-3 w-20 text-center">Responden</th>
                    <th className="p-3 w-24 text-center">Skor Rata2</th>
                    <th className="p-3 w-24 text-center">Kategori</th>
                    <th className="p-3 w-16 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUnitStats.map((unit, idx) => {
                    const isSelected = unit.unitName === currentActiveUnitName;
                    const catInfo = getCategoryFromScore(unit.averageScore);

                    return (
                      <tr 
                        key={unit.unitName}
                        onClick={() => setSelectedUnitDetail(unit.unitName)}
                        className={`cursor-pointer transition ${
                          isSelected 
                            ? 'bg-emerald-50/70 border-l-4 border-l-emerald-600 font-medium' 
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-3 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900 leading-tight">
                            {unit.unitName}
                          </div>
                          <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded mt-0.5 inline-block">
                            {unit.category}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span className="font-semibold text-slate-700">{unit.totalRespondents}</span>
                          <span className="text-[10px] text-slate-400 block">ASN</span>
                        </td>
                        <td className="p-3 text-center">
                          <span className="font-bold text-sm text-slate-900">{unit.averageScore}</span>
                          <span className="text-[10px] text-slate-400 block">/ 5.00</span>
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${catInfo.badgeColor}`}>
                            {catInfo.level}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            className="text-emerald-600 hover:text-emerald-800 font-bold text-xs cursor-pointer"
                          >
                            Pilih →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Selected OPD Deep Dive Profile (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          {activeUnitData ? (
            <div>
              <div className="border-b border-slate-100 pb-3 mb-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Profil Analisis Unit Terpilih
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1.5 leading-snug">
                  {activeUnitData.unitName}
                </h3>
              </div>

              {/* Score Snapshot */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-500 block font-medium">Rata-rata Skor OPD</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl font-black text-emerald-600">{activeUnitData.averageScore}</span>
                    <span className="text-xs text-slate-400">/ 5.00</span>
                  </div>
                  <div className="text-[11px] mt-1">
                    {activeUnitData.averageScore >= cityAverage ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                        <TrendingUp className="w-3.5 h-3.5" /> +{(activeUnitData.averageScore - cityAverage).toFixed(2)} dari rata-rata kota
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold flex items-center gap-0.5">
                        <TrendingDown className="w-3.5 h-3.5" /> -{(cityAverage - activeUnitData.averageScore).toFixed(2)} dari rata-rata kota
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-500 block font-medium">Partisipasi Responden</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl font-black text-slate-900">{activeUnitData.totalRespondents}</span>
                    <span className="text-xs text-slate-400">Pegawai</span>
                  </div>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryFromScore(activeUnitData.averageScore).badgeColor}`}>
                    {activeUnitData.categoryLevel}
                  </span>
                </div>
              </div>

              {/* Radar: Unit vs City Average */}
              <div className="mb-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Komparasi 12 Aspek (Unit vs Kota Samarinda)
                </h4>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={comparisonRadarData} outerRadius="68%">
                      <PolarGrid stroke="#E2E8F0" />
                      <PolarAngleAxis dataKey="aspect" tick={{ fontSize: 9, fill: '#334155', fontWeight: 600 }} />
                      <PolarRadiusAxis domain={[0, 5]} angle={90} tick={{ fontSize: 8 }} />
                      <Radar
                        name={activeUnitData.unitName.slice(0, 15) + '...'}
                        dataKey="unitScore"
                        stroke="#059669"
                        fill="#10B981"
                        fillOpacity={0.5}
                      />
                      <Radar
                        name="Rata-rata Kota"
                        dataKey="cityScore"
                        stroke="#94A3B8"
                        fill="#94A3B8"
                        fillOpacity={0.2}
                      />
                      <Tooltip 
                        formatter={(val: any, name: any, item: any) => [`${val} / 5.00`, `${item.payload.aspect} - ${item.payload.name}`]}
                        contentStyle={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: '8px', fontSize: '11px', border: 'none' }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Strengths & Gaps for this OPD */}
              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex items-start gap-2 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <span className="font-bold block">Aspek Paling Dipahami di Unit Ini:</span>
                    <span className="text-[11px] text-emerald-800">{activeUnitData.highestAspect.questionText} ({activeUnitData.highestAspect.score} / 5.00)</span>
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-start gap-2 text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <span className="font-bold block">Aspek Butuh Sosialisasi Tambahan:</span>
                    <span className="text-[11px] text-amber-800">{activeUnitData.lowestAspect.questionText} ({activeUnitData.lowestAspect.score} / 5.00)</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 text-sm">
              Pilih salah satu unit kerja di tabel untuk melihat analisis detail.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
