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
  showFormsModal
}) {
  const tools = [
    { id: 'select', label: 'সিলেক্ট', icon: MousePointer },
    { id: 'editText', label: 'লেখা এডিট', icon: FileEdit, highlight: true },
    { id: 'whiteout', label: 'হোয়াইটআউট', icon: Eraser },
    { id: 'redact', label: 'রিড্যাক্ট (স্থায়ী)', icon: EyeOff, danger: true },
    { id: 'text', label: 'নতুন টেক্সট', icon: Type },
    { id: 'pen', label: 'পেন', icon: Pen },
    { id: 'highlighter', label: 'হাইলাইটার', icon: Highlighter },
    { id: 'rect', label: 'বক্স', icon: Square },
    { id: 'circle', label: 'বৃত্ত', icon: Circle },
    { id: 'line', label: 'লাইন', icon: Minus },
  ];

  const colors = [
    { label: 'কালো', value: '#191C1A' },
    { label: 'সবুজ', value: '#004831' },
    { label: 'লাল', value: '#BA1A1A' },
    { label: 'নীল', value: '#1d4ed8' },
    { label: 'কমলা', value: '#9B4500' },
    { label: 'হলুদ', value: '#f59e0b' },
  ];

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant px-3 py-2 flex flex-wrap items-center justify-between text-on-surface select-none z-20 gap-2">
      {/* File & Page Navigation */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onOpenPdf}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface border border-outline-variant transition"
          title="পিডিএফ ফাইল ওপেন করুন (Ctrl+O)"
        >
          <FolderOpen className="w-3.5 h-3.5 text-primary" />
          <span className="hidden sm:inline">ওপেন</span>
        </button>

        <button
          onClick={onQuickSavePdf}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary hover:bg-primary-container text-xs font-semibold text-on-primary transition shadow-sm active:scale-95"
          title="১-ক্লিকে সরাসরি ডাউনলোড ফোল্ডারে সেভ করুন"
        >
          <Zap className="w-3.5 h-3.5 fill-white" />
          <span>কুইক সেভ</span>
        </button>

        <button
          onClick={onSavePdf}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-tint hover:bg-surface-variant text-xs font-semibold text-on-primary-tint transition"
          title="পছন্দের লোকেশনে সেভ করুন (Save As)"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Save As</span>
        </button>

        {onPrintPdf && (
          <button
            onClick={onPrintPdf}
            className="p-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant transition"
            title="প্রিন্ট করুন (Ctrl+P)"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="h-5 w-px bg-outline-variant mx-0.5 hidden sm:block" />

        {/* Page Nav */}
        <div className="flex items-center gap-0.5 bg-surface-container-low rounded-full px-2 py-1 border border-outline-variant">
          <button
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            className="p-0.5 hover:text-primary disabled:opacity-30 rounded-full"
            title="আগের পৃষ্ঠা"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] text-on-surface font-label font-semibold px-1">
            {currentPage}/{pageCount || 1}
          </span>
          <button
            onClick={onNextPage}
            disabled={currentPage >= pageCount}
            className="p-0.5 hover:text-primary disabled:opacity-30 rounded-full"
            title="পরবর্তী পৃষ্ঠা"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {onToggleSearch && (
          <button
            onClick={onToggleSearch}
            className="p-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-on-surface-variant hover:text-primary border border-outline-variant transition"
            title="ডকুমেন্টে খুঁজুন (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Editing Tools */}
      <div className="flex items-center gap-1 bg-surface-container-low rounded-full p-1 border border-outline-variant">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const isActive = currentTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => setCurrentTool(tool.id)}
              title={tool.label}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isActive
                  ? tool.danger
                    ? 'bg-error text-on-error shadow-sm'
                    : 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">{tool.label}</span>
            </button>
          );
        })}

        <div className="h-4 w-px bg-outline-variant mx-0.5" />

        <button
          onClick={onOpenSignatureModal}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-primary hover:bg-primary-tint transition"
          title="ডিজিটাল স্বাক্ষর যোগ করুন"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">স্বাক্ষর</span>
        </button>

        {onInsertImage && (
          <button
            onClick={onInsertImage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-on-surface-variant hover:text-primary hover:bg-primary-tint transition"
            title="ছবি বা লোগো ইনসার্ট করুন"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">ছবি</span>
          </button>
        )}

        {onOpenStampModal && (
          <button
            onClick={onOpenStampModal}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-secondary hover:bg-secondary-container/60 transition"
            title="স্ট্যাম্প বসান"
          >
            <Stamp className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">স্ট্যাম্প</span>
          </button>
        )}

        {onOpenOcrModal && (
          <button
            onClick={onOpenOcrModal}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-secondary hover:bg-secondary-container/60 transition"
            title="বাংলা/ইংরেজি OCR"
          >
            <ScanText className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">OCR</span>
          </button>
        )}

        {hasForms && (
          <button
            onClick={onToggleForms}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold transition ${
              showFormsModal ? 'bg-primary text-on-primary' : 'text-primary hover:bg-primary-tint'
            }`}
            title="ইন্টারেক্টিভ ফর্ম পূরণ করুন"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Style, Undo/Redo, & Zoom */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1 bg-surface-container-low rounded-full px-2.5 py-1.5 border border-outline-variant">
          {colors.map((c) => (
            <button
              key={c.value}
              onClick={() => setColor(c.value)}
              title={c.label}
              className={`w-3.5 h-3.5 rounded-full border transition transform ${
                color === c.value ? 'scale-125 border-on-surface ring-2 ring-primary/40' : 'border-outline-variant'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>

        <div className="flex items-center gap-0.5 bg-surface-container-low rounded-full px-1.5 py-1 border border-outline-variant">
          <button
            onClick={() => onFontSizeChange(Math.max(8, Number(fontSize) - 2))}
            className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-surface-container text-xs font-bold"
            title="ফন্ট ছোট (-2)"
          >
            -
          </button>
          <span className="text-[11px] font-label font-semibold text-primary min-w-[26px] text-center">
            {fontSize}
          </span>
          <button
            onClick={() => onFontSizeChange(Math.min(96, Number(fontSize) + 2))}
            className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-surface-container text-xs font-bold"
            title="ফন্ট বড় (+2)"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-0.5 bg-surface-container-low rounded-full p-1 border border-outline-variant">
          <button onClick={onUndo} disabled={!canUndo} className="p-1 rounded-full hover:bg-surface-container disabled:opacity-30 transition" title="আনডু (Ctrl+Z)">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={onRedo} disabled={!canRedo} className="p-1 rounded-full hover:bg-surface-container disabled:opacity-30 transition" title="রিডু (Ctrl+Y)">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 bg-surface-container-low rounded-full p-1 border border-outline-variant">
          <button onClick={onFitPage} className="p-1 hover:bg-surface-container rounded-full text-primary" title="পুরো পেজ ফিট">
            <Maximize className="w-3.5 h-3.5" />
          </button>
          <button onClick={onFitWidth} className="p-1 hover:bg-surface-container rounded-full text-primary" title="প্রস্থে ফিট">
            <StretchHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(2))))}
            className="p-1 hover:bg-surface-container rounded-full"
            title="জুম আউট"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-label font-semibold px-1 min-w-[38px] text-center text-on-surface">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
            className="p-1 hover:bg-surface-container rounded-full"
            title="জুম ইন"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
