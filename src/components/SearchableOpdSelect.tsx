import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, 
  ChevronDown, 
  X, 
  Check, 
  Building, 
  Building2,
  Sparkles,
  Layers,
  HelpCircle
} from 'lucide-react';
import { UnitKerjaOption } from '../types';

interface SearchableOpdSelectProps {
  options: UnitKerjaOption[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Badan: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Dinas: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Sekretariat: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  Inspektorat: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  Kecamatan: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  RSUD: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  Satuan: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  Lainnya: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' },
};

export const SearchableOpdSelect: React.FC<SearchableOpdSelectProps> = ({
  options,
  value,
  onChange,
  required = false,
  disabled = false,
  placeholder = 'Cari atau pilih Perangkat Daerah (OPD)...'
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Autofocus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      setActiveIndex(-1);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Distinct categories available in current options
  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(options.map(o => o.category || 'Lainnya')));
    return ['SEMUA', ...cats.sort()];
  }, [options]);

  // Filtered options based on search query and category filter
  const filteredOptions = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return options.filter(opd => {
      const matchCategory = selectedCategory === 'SEMUA' || opd.category === selectedCategory;
      if (!matchCategory) return false;

      if (!query) return true;

      const nameMatch = opd.name.toLowerCase().includes(query);
      const idMatch = opd.id.toLowerCase().includes(query);
      const catMatch = opd.category.toLowerCase().includes(query);

      return nameMatch || idMatch || catMatch;
    });
  }, [options, searchQuery, selectedCategory]);

  const selectedOpdObject = useMemo(() => {
    return options.find(o => o.name === value || o.id === value);
  }, [options, value]);

  const handleSelect = (opdName: string) => {
    onChange(opdName);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredOptions.length) {
        handleSelect(filteredOptions[activeIndex].name);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const renderHighlightedText = (text: string, highlight: string) => {
    if (!highlight.trim()) return text;
    const parts = text.split(new RegExp(`(${highlight})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() ? (
            <mark key={i} className="bg-amber-200 text-slate-900 rounded-xs px-0.5 font-bold">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  return (
    <div ref={containerRef} className="relative w-full text-slate-800">
      
      {/* Trigger Button / Display Bar */}
      <div
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-[52px] bg-slate-50 border rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-all ${
          isOpen
            ? 'ring-2 ring-emerald-500 border-emerald-500 bg-white shadow-md'
            : 'border-slate-300 hover:border-slate-400 hover:bg-slate-100/70'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-100' : ''}`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
            value ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'
          }`}>
            <Building className="w-4 h-4" />
          </div>

          {value ? (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm sm:text-base text-slate-900 truncate">
                  {value}
                </span>
                {selectedOpdObject && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    CATEGORY_COLORS[selectedOpdObject.category]?.bg || 'bg-slate-100'
                  } ${CATEGORY_COLORS[selectedOpdObject.category]?.text || 'text-slate-700'} ${
                    CATEGORY_COLORS[selectedOpdObject.category]?.border || 'border-slate-200'
                  }`}>
                    {selectedOpdObject.category}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <span className="text-slate-400 text-sm sm:text-base font-normal truncate">
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-200/80 transition cursor-pointer"
              title="Hapus pilihan"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180 text-emerald-600' : ''}`} />
        </div>
      </div>

      {/* Hidden input for HTML form validation */}
      {required && (
        <input
          type="text"
          value={value}
          onChange={() => {}}
          required
          className="sr-only"
          tabIndex={-1}
        />
      )}

      {/* Dropdown Popover with Search & Filters */}
      {isOpen && (
        <div className="absolute z-50 mt-2 left-0 right-0 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          
          {/* Search Box Header */}
          <div className="p-3 border-b border-slate-100 bg-slate-50/80">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ketik nama dinas, badan, kecamatan, atau singkatan (e.g. BKPSDM, Disdik, PUPR)..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
              {availableCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* OPD Options List */}
          <div ref={listRef} className="max-h-64 sm:max-h-72 overflow-y-auto p-2 space-y-1 divide-y divide-slate-50">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opd, idx) => {
                const isSelected = value === opd.name;
                const isHighlighted = activeIndex === idx;
                const catStyle = CATEGORY_COLORS[opd.category] || CATEGORY_COLORS.Lainnya;

                return (
                  <div
                    key={opd.id}
                    onClick={() => handleSelect(opd.name)}
                    className={`p-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition text-left ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-950 font-semibold border border-emerald-200'
                        : isHighlighted
                        ? 'bg-slate-100 text-slate-900'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
                        {opd.category}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium leading-snug">
                          {renderHighlightedText(opd.name, searchQuery)}
                        </p>
                        {opd.totalPNSApprox && (
                          <span className="text-[10px] text-slate-600 block mt-0.5">
                            Est. {opd.totalPNSApprox} ASN
                          </span>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-6 text-center text-slate-500 text-xs sm:text-sm">
                <Building2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <p className="font-semibold text-slate-700">Tidak ditemukan OPD dengan kata kunci "{searchQuery}"</p>
                <p className="text-slate-400 text-xs mt-1">Silakan periksa kembali ejaan atau kata kunci pencarian Perangkat Daerah Anda.</p>
              </div>
            )}
          </div>

          {/* Footer bar */}
          <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Menampilkan <strong>{filteredOptions.length}</strong> Perangkat Daerah</span>
            <span className="text-slate-400 hidden sm:inline">Gunakan tombol ↑ ↓ Enter untuk memilih</span>
          </div>
        </div>
      )}
    </div>
  );
};
