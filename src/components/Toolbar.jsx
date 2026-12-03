import React from 'react';
import {
  FolderOpen,
  Save,
  Zap,
  MousePointer,
  FileEdit,
  Type,
  Pen,
  Highlighter,
  Square,
  Circle,
  Minus,
  PenTool,
  Eraser,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Undo2,
  Redo2,
  Maximize,
  StretchHorizontal,
  LayoutGrid,
  Scissors,
  ImagePlus,
  Stamp,
  Search,
  Printer,
  ScanText,
  EyeOff
} from 'lucide-react';

export default function Toolbar({
  currentTool,
  setCurrentTool,
  color,
  setColor,
  fontSize,
  onFontSizeChange,
  strokeWidth,
  setStrokeWidth,
  zoom,
  setZoom,
  onFitPage,
  onFitWidth,
  currentPage,
  pageCount,
  onPrevPage,
  onNextPage,
  onOpenPdf,
  onSavePdf,
  onQuickSavePdf,
  onOpenSignatureModal,
  onInsertImage,
  onOpenStampModal,
  onToggleSearch,
  onPrintPdf,
  onOpenOcrModal,
  onUndo,
  canUndo,
  onRedo,
  canRedo,
  hasForms,
  onToggleForms,
  showFormsModal,
  onGoToOrganizer,
  onOpenSplit
}) {
  const tools = [
    { id: 'select', label: 'সিলেক্ট', icon: MousePointer },
    { id: 'editText', label: 'লেখা এডিট', icon: FileEdit, highlight: true },
    { id: 'whiteout', label: 'হোয়াইটআউট', icon: Eraser },
    { id: 'redact', label: 'রিড্যাক্ট (স্থায়ী)', icon: EyeOff },
    { id: 'text', label: 'নতুন টেক্সট', icon: Type },
    { id: 'pen', label: 'পেন', icon: Pen },
    { id: 'highlighter', label: 'হাইলাইটার', icon: Highlighter },
    { id: 'rect', label: 'বক্স', icon: Square },
    { id: 'circle', label: 'বৃত্ত', icon: Circle },
    { id: 'line', label: 'লাইন', icon: Minus },
  ];

  const colors = [
    { label: 'কালো', value: '#0f172a' },
    { label: 'লাল', value: '#ef4444' },
    { label: 'নীল', value: '#2563eb' },
    { label: 'সবুজ', value: '#10b981' },
    { label: 'হলুদ', value: '#f59e0b' },
    { label: 'সাদা', value: '#ffffff' },
  ];

  return (
    <header className="bg-slate-800 border-b border-slate-700 px-3 py-2 flex flex-wrap items-center justify-between text-slate-200 select-none shadow-md z-20 gap-2">
      {/* File & Page Navigation */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onOpenPdf}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium text-white transition shadow"
          title="পিডিএফ ফাইল ওপেন করুন (Ctrl+O)"
        >
          <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden sm:inline">ওপেন</span>
        </button>

        <button
          onClick={onQuickSavePdf}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition shadow-lg shadow-emerald-600/30 active:scale-95"
          title="১-ক্লিকে সরাসরি ডাউনলোড ফোল্ডারে সেভ করুন (Ctrl+S)"
        >
          <Zap className="w-3.5 h-3.5 fill-emerald-200 text-emerald-200" />
          <span>কুইক সেভ</span>
        </button>

        <button
          onClick={onSavePdf}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition shadow shadow-blue-600/30"
          title="পছন্দের লোকেশনে সেভ করুন (Save As)"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Save As</span>
        </button>

        {onPrintPdf && (
          <button
            onClick={onPrintPdf}
            className="p-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-200 transition"
            title="প্রিন্ট করুন (Ctrl+P)"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="h-5 w-px bg-slate-700 mx-0.5 hidden sm:block" />

        {/* Page Nav */}
        <div className="flex items-center gap-0.5 bg-slate-900/80 rounded-lg px-1.5 py-1 border border-slate-700/60">
          <button
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            className="p-0.5 hover:text-white disabled:opacity-30 rounded"
            title="আগের পৃষ্ঠা"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] text-slate-300 font-mono px-1">
            {currentPage}/{pageCount || 1}
          </span>
          <button
            onClick={onNextPage}
            disabled={currentPage >= pageCount}
            className="p-0.5 hover:text-white disabled:opacity-30 rounded"
            title="পরবর্তী পৃষ্ঠা"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Search */}
        {onToggleSearch && (
          <button
            onClick={onToggleSearch}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition"
            title="ডকুমেন্টে খুঁজুন (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5 text-blue-400" />
          </button>
        )}
      </div>

      {/* Editing Tools */}
      <div className="flex items-center gap-1 bg-slate-900/90 rounded-xl p-1 border border-slate-700/80">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const isActive = currentTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => setCurrentTool(tool.id)}
              title={tool.label}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition ${
                isActive
                  ? tool.highlight
                    ? 'bg-amber-600 text-white shadow'
                    : 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">{tool.label}</span>
            </button>
          );
        })}

        <div className="h-4 w-px bg-slate-700 mx-0.5" />

        {/* Signature */}
        <button
          onClick={onOpenSignatureModal}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:bg-slate-800 hover:text-emerald-300 transition"
          title="ডিজিটাল স্বাক্ষর যোগ করুন"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">স্বাক্ষর</span>
        </button>

        {/* Image/Logo Insert */}
        {onInsertImage && (
          <button
            onClick={onInsertImage}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-cyan-400 hover:bg-slate-800 hover:text-cyan-300 transition"
            title="ছবি বা লোগো ইনসার্ট করুন"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">ছবি</span>
          </button>
        )}

        {/* Stamp */}
        {onOpenStampModal && (
          <button
            onClick={onOpenStampModal}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-rose-400 hover:bg-slate-800 hover:text-rose-300 transition"
            title="স্ট্যাম্প বসান (APPROVED / PAID / CONFIDENTIAL)"
          >
            <Stamp className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">স্ট্যাম্প</span>
          </button>
        )}

        {/* OCR */}
        {onOpenOcrModal && (
          <button
            onClick={onOpenOcrModal}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-amber-400 hover:bg-slate-800 hover:text-amber-300 transition"
            title="অফলাইন বাংলা/ইংরেজি OCR (স্ক্যান থেকে টেক্সট)"
          >
            <ScanText className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">OCR</span>
          </button>
        )}

        {hasForms && (
          <button
            onClick={onToggleForms}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition ${
              showFormsModal
                ? 'bg-purple-600 text-white'
                : 'text-purple-400 hover:bg-slate-800'
            }`}
            title="ইন্টারেক্টিভ ফর্ম পূরণ করুন"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Style, Undo/Redo, & Zoom */}
      <div className="flex items-center gap-1.5">
        {/* Colors */}
        <div className="flex items-center gap-1 bg-slate-900/80 rounded-lg px-2 py-1.5 border border-slate-700/60">
          {colors.map((c) => (
            <button
              key={c.value}
              onClick={() => setColor(c.value)}
              title={c.label}
              className={`w-3.5 h-3.5 rounded-full border transition transform ${
                color === c.value ? 'scale-125 border-white ring-1 ring-blue-400' : 'border-slate-600'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>

        {/* Font Size Stepper */}
        <div className="flex items-center gap-1 bg-slate-900/80 rounded-lg px-1.5 py-1 border border-slate-700/60">
          <button
            onClick={() => onFontSizeChange(Math.max(8, Number(fontSize) - 2))}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-700 text-xs font-bold"
            title="ফন্ট ছোট (-2)"
          >
            -
          </button>
          <span className="text-[11px] font-mono text-blue-300 min-w-[26px] text-center">
            {fontSize}
          </span>
          <button
            onClick={() => onFontSizeChange(Math.min(96, Number(fontSize) + 2))}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-700 text-xs font-bold"
            title="ফন্ট বড় (+2)"
          >
            +
          </button>
        </div>

        {/* Undo & Redo */}
        <div className="flex items-center gap-0.5 bg-slate-900/80 rounded-lg p-1 border border-slate-700/60">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="p-1 rounded hover:bg-slate-700 disabled:opacity-30 transition"
            title="আনডু (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="p-1 rounded hover:bg-slate-700 disabled:opacity-30 transition"
            title="রিডু (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Fit & Zoom */}
        <div className="flex items-center gap-0.5 bg-slate-900/80 rounded-lg p-1 border border-slate-700/60">
          <button onClick={onFitPage} className="p-1 hover:bg-slate-800 rounded text-blue-400" title="পুরো পেজ ফিট">
            <Maximize className="w-3.5 h-3.5" />
          </button>
          <button onClick={onFitWidth} className="p-1 hover:bg-slate-800 rounded text-emerald-400" title="প্রস্থে ফিট">
            <StretchHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(2))))}
            className="p-1 hover:text-white rounded"
            title="জুম আউট"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono px-1 min-w-[36px] text-center text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
            className="p-1 hover:text-white rounded"
            title="জুম ইন"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
