import { ScaleDefinition, SurveyQuestion, UnitKerjaOption } from '../types';

export const SURVEY_QUESTIONS: SurveyQuestion[] = [
  {
    id: 'q1',
    code: 'P1',
    category: 'Dasar',
    text: 'Saya memahami tujuan utama Manajemen Talenta ASN',
    description: 'Pemahaman tentang visi, misi, dan manfaat Manajemen Talenta untuk mewujudkan ASN profesional, berbasis sistem merit, dan percepatan karier.',
    keyAspect: 'Tujuan Manajemen Talenta'
  },
  {
    id: 'q2',
    code: 'P2',
    category: 'Talent Box',
    text: 'Saya memahami apa yang dimaksud Talent Box/9-Box.',
    description: 'Pemahaman tentang matriks 9 kotak (kombinasi sumbu Kinerja dan sumbu Potensial) untuk memetakan profil talenta ASN.',
    keyAspect: 'Konsep Matriks 9-Box'
  },
  {
    id: 'q3',
    code: 'P3',
    category: 'Talent Box',
    text: 'Saya mengetahui posisi Talent Box saya saat ini.',
    description: 'Mengetahui di kotak/kuadran mana posisi pemetaan pribadi berdasarkan hasil evaluasi kinerja dan uji kompetensi/potensi terakhir.',
    keyAspect: 'Posisi 9-Box Pribadi'
  },
  {
    id: 'q4',
    code: 'P4',
    category: 'Penilaian',
    text: 'Saya memahami faktor yang memengaruhi nilai kinerja.',
    description: 'Mengetahui komponen SKP, capaian target kinerja organisasi/individu, perilaku kerja, dan penilaian berkala.',
    keyAspect: 'Faktor Nilai Kinerja'
  },
  {
    id: 'q5',
    code: 'P5',
    category: 'Penilaian',
    text: 'Saya memahami faktor yang memengaruhi nilai potensial.',
    description: 'Mengetahui asesmen kompetensi (manajerial, sosio-kultural, teknis), kualifikasi pendidikan, rekam jejak, dan uji potensi.',
    keyAspect: 'Faktor Nilai Potensial'
  },
  {
    id: 'q6',
    code: 'P6',
    category: 'Pengembangan',
    text: 'Saya mengetahui tindakan yang dapat saya lakukan untuk meningkatkan aspek yang masih rendah.',
    description: 'Langkah konkret perbaikan kinerja, peningkatan kompetensi mandiri, pelatihan, coaching/mentoring, atau pemenuhan jam pelajaran (JP).',
    keyAspect: 'Aksi Peningkatan Diri'
  },
  {
    id: 'q7',
    code: 'P7',
    category: 'Penilaian',
    text: 'Saya pernah menerima penjelasan/feedback mengenai hasil pemetaan saya.',
    description: 'Mendapatkan sesi umpan balik atau penjelasan dari atasan langsung/BKPSDM terkait alasan penempatan kotak dan area pengembangan.',
    keyAspect: 'Feedback Hasil Pemetaan'
  },
  {
    id: 'q8',
    code: 'P8',
    category: 'Pengembangan',
    text: 'Saya memahami apa yang dimaksud Individual Development Plan (IDP).',
    description: 'Rencana Pengembangan Individu berbasis kebutuhan riil untuk menutup gap kompetensi dan mempersiapkan jenjang karier berikutnya.',
    keyAspect: 'Pemahaman IDP'
  },
  {
    id: 'q9',
    code: 'P9',
    category: 'Karier & Konsultasi',
    text: 'Saya memahami apa yang dimaksud Talent Pool.',
    description: 'Kelompok pegawai potensial dan berkinerja tinggi (biasanya kotak 7, 8, 9) yang disiapkan untuk suksesi jabatan strategis.',
    keyAspect: 'Pemahaman Talent Pool'
  },
  {
    id: 'q10',
    code: 'P10',
    category: 'Karier & Konsultasi',
    text: 'Saya memahami apa yang dimaksud Talent Matching.',
    description: 'Proses pencocokan antara profil kompetensi dan kualifikasi talenta dengan persyaratan jabatan target suksesi.',
    keyAspect: 'Pemahaman Talent Matching'
  },
  {
    id: 'q11',
    code: 'P11',
    category: 'Karier & Konsultasi',
    text: 'Saya mengetahui kanal BKPSDM untuk konsultasi Manajemen Talenta.',
    description: 'Mengetahui layanan helpdesk, konsultasi langsung, nomor hotline, email, atau portal kepegawaian BKPSDM Samarinda.',
    keyAspect: 'Kanal Konsultasi BKPSDM'
  },
  {
    id: 'q12',
    code: 'P12',
    category: 'Karier & Konsultasi',
    text: 'Saya memahami hubungan kinerja, potensi, Talent Box, pengembangan dan karier.',
    description: 'Pemahaman terintegrasi bagaimana hasil pemetaan bermuara pada mutasi, promosi, rotasi, dan pembinaan ASN yang adil dan transparan.',
    keyAspect: 'Korelasi Holistik Manajemen Talenta'
  }
];

export const SCALE_DEFINITIONS: ScaleDefinition[] = [
  {
    value: 1,
    label: 'Sangat tidak paham',
    description: 'Belum pernah mendengar atau sama sekali tidak mengerti maksud dan mekanismenya.',
    color: '#EF4444', // red-500
    badgeBg: 'bg-red-50 border-red-200 text-red-700',
    badgeText: '1 - Sangat Tidak Paham'
  },
  {
    value: 2,
    label: 'Tidak paham',
    description: 'Pernah mendengar istilahnya tetapi tidak memahami definisi atau penerapannya.',
    color: '#F97316', // orange-500
    badgeBg: 'bg-orange-50 border-orange-200 text-orange-700',
    badgeText: '2 - Tidak Paham'
  },
  {
    value: 3,
    label: 'Cukup Paham',
    description: 'Memahami secara garis besar namun masih memerlukan panduan dan penjelasan lebih detail.',
    color: '#EAB308', // yellow-500
    badgeBg: 'bg-amber-50 border-amber-200 text-amber-800',
    badgeText: '3 - Cukup Paham'
  },
  {
    value: 4,
    label: 'Paham',
    description: 'Memahami dengan baik konsep, alur proses, dan penerapannya dalam karier ASN.',
    color: '#3B82F6', // blue-500
    badgeBg: 'bg-blue-50 border-blue-200 text-blue-700',
    badgeText: '4 - Paham'
  },
  {
    value: 5,
    label: 'Sangat paham',
    description: 'Sangat menguasai, memahami implikasi strategis, dan mampu menjelaskan kepada rekan kerja lain.',
    color: '#10B981', // emerald-500
    badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    badgeText: '5 - Sangat Paham'
  }
];

export const SAMARINDA_OPD_LIST: UnitKerjaOption[] = [
  // Badan
  { id: 'bkpsdm', name: 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM)', category: 'Badan' },
  { id: 'bappeda', name: 'Badan Perencanaan Pembangunan Daerah, Penelitian dan Pengembangan (Bappedalitbang)', category: 'Badan' },
  { id: 'bpkad', name: 'Badan Pengelolaan Keuangan dan Aset Daerah (BPKAD)', category: 'Badan' },
  { id: 'bapenda', name: 'Badan Pendapatan Daerah (Bapenda)', category: 'Badan' },
  { id: 'bpbd', name: 'Badan Penanggulangan Bencana Daerah (BPBD)', category: 'Badan' },
  { id: 'bakesbangpol', name: 'Badan Kesatuan Bangsa dan Politik (Bakesbangpol)', category: 'Badan' },

  // Dinas
  { id: 'disdikbud', name: 'Dinas Pendidikan dan Kebudayaan (Disdikbud)', category: 'Dinas' },
  { id: 'dinkes', name: 'Dinas Kesehatan (Dinkes)', category: 'Dinas' },
  { id: 'dpupr', name: 'Dinas Pekerjaan Umum dan Penataan Ruang (DPUPR)', category: 'Dinas' },
  { id: 'disperkim', name: 'Dinas Perumahan dan Kawasan Permukiman (Disperkim)', category: 'Dinas' },
  { id: 'diskominfo', name: 'Dinas Komunikasi dan Informatika (Diskominfo)', category: 'Dinas' },
  { id: 'dpmptsp', name: 'Dinas Penanaman Modal dan PTSP (DPMPTSP)', category: 'Dinas' },
  { id: 'dishub', name: 'Dinas Perhubungan (Dishub)', category: 'Dinas' },
  { id: 'dlh', name: 'Dinas Lingkungan Hidup (DLH)', category: 'Dinas' },
  { id: 'disdukcapil', name: 'Dinas Kependudukan dan Pencatatan Sipil (Disdukcapil)', category: 'Dinas' },
  { id: 'dinsos', name: 'Dinas Sosial dan Pemberdayaan Masyarakat (Dinsos PM)', category: 'Dinas' },
  { id: 'disnaker', name: 'Dinas Tenaga Kerja (Disnaker)', category: 'Dinas' },
  { id: 'diskukm', name: 'Dinas Koperasi, UKM dan Perindustrian (Disperindagkop)', category: 'Dinas' },
  { id: 'disporapar', name: 'Dinas Pemuda, Olahraga dan Pariwisata (Disporapar)', category: 'Dinas' },
  { id: 'dppkb', name: 'Dinas Pemberdayaan Perempuan dan Perlindungan Anak (DP3A)', category: 'Dinas' },
  { id: 'dkpp', name: 'Dinas Ketahanan Pangan dan Pertanian (DKPP)', category: 'Dinas' },
  { id: 'disarpus', name: 'Dinas Perpustakaan dan Kearsipan (Disarpus)', category: 'Dinas' },
  { id: 'disdamkar', name: 'Dinas Pemadam Kebakaran dan Penyelamatan (Disdamkar)', category: 'Dinas' },

  // Inspektorat & Satuan
  { id: 'inspektorat', name: 'Inspektorat Daerah Kota Samarinda', category: 'Inspektorat' },
  { id: 'satpolpp', name: 'Satuan Polisi Pamong Praja (Satpol PP)', category: 'Satuan' },

  // Sekretariat
  { id: 'setda', name: 'Sekretariat Daerah Kota Samarinda (Setda)', category: 'Sekretariat' },
  { id: 'setwan', name: 'Sekretariat DPRD Kota Samarinda (Setwan)', category: 'Sekretariat' },

  // RSUD
  { id: 'rsud_iamoeis', name: 'RSUD Inche Abdoel Moeis Samarinda', category: 'RSUD' },

  // Kecamatan Kota Samarinda
  { id: 'kec_samarinda_kota', name: 'Kecamatan Samarinda Kota', category: 'Kecamatan' },
  { id: 'kec_samarinda_ulu', name: 'Kecamatan Samarinda Ulu', category: 'Kecamatan' },
  { id: 'kec_samarinda_ilir', name: 'Kecamatan Samarinda Ilir', category: 'Kecamatan' },
  { id: 'kec_samarinda_seberang', name: 'Kecamatan Samarinda Seberang', category: 'Kecamatan' },
  { id: 'kec_sungai_kunjang', name: 'Kecamatan Sungai Kunjang', category: 'Kecamatan' },
  { id: 'kec_palaran', name: 'Kecamatan Palaran', category: 'Kecamatan' },
  { id: 'kec_sambutan', name: 'Kecamatan Sambutan', category: 'Kecamatan' },
  { id: 'kec_sungai_pinang', name: 'Kecamatan Sungai Pinang', category: 'Kecamatan' },
  { id: 'kec_samarinda_utara', name: 'Kecamatan Samarinda Utara', category: 'Kecamatan' },
  { id: 'kec_loa_janan_ilir', name: 'Kecamatan Loa Janan Ilir', category: 'Kecamatan' }
];

export function getCategoryFromScore(avgScore: number): {
  level: 'Sangat Rendah' | 'Rendah' | 'Cukup' | 'Tinggi' | 'Sangat Tinggi';
  badgeColor: string;
  bgColor: string;
  description: string;
} {
  if (avgScore >= 4.2) {
    return {
      level: 'Sangat Tinggi',
      badgeColor: 'text-emerald-700 bg-emerald-100 border-emerald-300',
      bgColor: 'bg-emerald-500',
      description: 'Pemahaman Manajemen Talenta sangat matang, ASN memahami peran strategis dan implementasinya secara komprehensif.'
    };
  } else if (avgScore >= 3.4) {
    return {
      level: 'Tinggi',
      badgeColor: 'text-blue-700 bg-blue-100 border-blue-300',
      bgColor: 'bg-blue-500',
      description: 'Pemahaman baik, sebagian besar ASN mengerti alur sistem merit dan kotak talenta meski butuh penguatan di aspek teknis IDP/Feedback.'
    };
  } else if (avgScore >= 2.6) {
    return {
      level: 'Cukup',
      badgeColor: 'text-amber-800 bg-amber-100 border-amber-300',
      bgColor: 'bg-amber-500',
      description: 'Pemahaman mendasar, ASN mengetahui istilah umum tetapi belum memahami posisi personal, feedback, atau IDP pengembangan.'
    };
  } else if (avgScore >= 1.8) {
    return {
      level: 'Rendah',
      badgeColor: 'text-orange-700 bg-orange-100 border-orange-300',
      bgColor: 'bg-orange-500',
      description: 'Tingkat literasi manajemen talenta rendah, memerlukan program sosialisasi dan bimbingan teknis intensif dari BKPSDM.'
    };
  } else {
    return {
      level: 'Sangat Rendah',
      badgeColor: 'text-red-700 bg-red-100 border-red-300',
      bgColor: 'bg-red-500',
      description: 'Pemahaman sangat minim, mayoritas ASN belum mengetahui mekanisme dan manfaat Manajemen Talenta di Pemkot Samarinda.'
    };
  }
}
