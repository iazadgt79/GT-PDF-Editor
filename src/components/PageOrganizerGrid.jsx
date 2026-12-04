import React, { useState } from 'react';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square,
  Scissors,
  Download,
  ArrowLeft,
  Save,
  PlusSquare,
  GripVertical
} from 'lucide-react';

export default function PageOrganizerGrid({
  pageCount,
  thumbnails = {},
  onRotatePage,
  onRotateAllPages,
  onInsertBlankPage,
  onDeletePage,
  onMovePage,
  onDeleteMultiplePages,
  onExtractPages,
  onOpenSplitModal,
  onBackToEditor,
  onSaveCurrentDoc
}) {
  const [selectedPages, setSelectedPages] = useState(new Set());
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  const toggleSelectPage = (pageIdx) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageIdx)) next.delete(pageIdx);
      else next.add(pageIdx);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedPages.size === pageCount) {
      setSelectedPages(new Set());
    } else {
      setSelectedPages(new Set(Array.from({ length: pageCount }, (_, i) => i)));
    }
  };

  const handleBatchDelete = () => {
    if (selectedPages.size === 0) return;
    if (selectedPages.size >= pageCount) {
      alert('সবগুলো পৃষ্ঠা মুছে ফেলা যাবে না। অন্তত ১টি পৃষ্ঠা রাখতে হবে।');
      return;
    }
    if (window.confirm(`আপনি কি নিশ্চিত যে নির্বাচিত ${selectedPages.size}টি পৃষ্ঠা মুছে ফেলতে চান?`)) {
      onDeleteMultiplePages(Array.from(selectedPages));
      setSelectedPages(new Set());
    }
  };

  const handleBatchExtract = () => {
    if (selectedPages.size === 0) return;
    onExtractPages(Array.from(selectedPages).sort((a, b) => a - b));
  };

  // HTML5 Drag-and-Drop page reorder handlers
  const handleDragStart = (e, idx) => {
    setDraggedIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (e, idx) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIdx !== idx) setDragOverIdx(idx);
  };

  const handleDrop = (e, targetIdx) => {
    e.preventDefault();
    const sourceIdx = draggedIdx !== null ? draggedIdx : parseInt(e.dataTransfer.getData('text/plain'), 10);
    setDraggedIdx(null);
    setDragOverIdx(null);
    if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
      onMovePage(sourceIdx, targetIdx);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-surface text-on-surface overflow-hidden select-none">
      {/* Top Header & Batch Action Bar */}
      <div className="bg-surface-container-lowest border-b border-outline-variant p-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToEditor}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface border border-outline-variant transition"
          >
            <ArrowLeft className="w-4 h-4 text-primary" />
            <span>এডিটরে ফিরে যান</span>
          </button>
          <div className="h-4 w-px bg-outline-variant hidden sm:block" />
          <div>
            <h2 className="font-headline text-sm font-bold text-on-surface hidden sm:block">
              ভিজ্যুয়াল পেজ অর্গানাইজার ({pageCount}টি পৃষ্ঠা)
            </h2>
            <p className="text-[10px] text-on-surface-variant hidden md:block">
              যেকোনো পেজ মাউস দিয়ে ড্র্যাগ করে অন্য পেজের জায়গায় ছেড়ে দিয়ে ক্রম সাজান
            </p>
          </div>
        </div>

        {/* Batch Operations */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface border border-outline-variant transition"
          >
            {selectedPages.size === pageCount ? (
              <CheckSquare className="w-3.5 h-3.5 text-primary" />
            ) : (
              <Square className="w-3.5 h-3.5 text-outline" />
            )}
            <span>{selectedPages.size === pageCount ? 'সব আনসিলেক্ট' : 'সব সিলেক্ট'}</span>
          </button>

          {onRotateAllPages && (
            <button
              onClick={() => onRotateAllPages(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-xs font-semibold text-on-surface border border-outline-variant transition"
              title="সব পৃষ্ঠা একসাথে ৯০° ডানে ঘোরান"
            >
              <RotateCw className="w-3.5 h-3.5 text-primary" />
              <span>সব রোটেট</span>
            </button>
          )}

          {onInsertBlankPage && (
            <button
              onClick={() => onInsertBlankPage()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-xs font-semibold text-on-surface border border-outline-variant transition"
              title="ডকুমেন্টের শেষে একটি খালি পৃষ্ঠা যোগ করুন"
            >
              <PlusSquare className="w-3.5 h-3.5 text-primary" />
              <span>খালি পেজ</span>
            </button>
          )}

          {selectedPages.size > 0 && (
            <>
              <button
                onClick={handleBatchExtract}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-tint hover:bg-surface-variant text-xs font-semibold text-on-primary-tint transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>এক্সট্র্যাক্ট ({selectedPages.size})</span>
              </button>

              <button
                onClick={handleBatchDelete}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-error hover:bg-error/90 text-xs font-semibold text-on-error transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ডিলিট ({selectedPages.size})</span>
              </button>
            </>
          )}

          <button
            onClick={onOpenSplitModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-xs font-semibold text-on-surface border border-outline-variant transition"
          >
            <Scissors className="w-3.5 h-3.5 text-primary" />
            <span>পেজ স্প্লিট</span>
          </button>

          <button
            onClick={onSaveCurrentDoc}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary hover:bg-primary-container text-xs font-semibold text-on-primary shadow-sm transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>সেভ করুন</span>
          </button>
        </div>
      </div>

      {/* Draggable Grid Container */}
      <div className="flex-1 overflow-y-auto p-6 sm:p-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {Array.from({ length: pageCount }, (_, i) => i).map((pageIdx) => {
            const pageNum = pageIdx + 1;
            const isSelected = selectedPages.has(pageIdx);
            const isDragged = draggedIdx === pageIdx;
            const isDragOver = dragOverIdx === pageIdx && draggedIdx !== pageIdx;
            const thumbUrl = thumbnails[pageNum];

            return (
              <div
                key={pageNum}
                draggable
                onDragStart={(e) => handleDragStart(e, pageIdx)}
                onDragOver={(e) => handleDragOver(e, pageIdx)}
                onDragLeave={() => setDragOverIdx(null)}
                onDrop={(e) => handleDrop(e, pageIdx)}
                onDragEnd={() => {
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={() => toggleSelectPage(pageIdx)}
                className={`group relative rounded-2xl border-2 transition-all duration-150 p-2.5 flex flex-col items-center bg-surface-container-lowest shadow-sm cursor-grab active:cursor-grabbing ${
                  isDragOver
                    ? 'border-primary ring-4 ring-primary/25 scale-105'
                    : isSelected
                    ? 'border-primary ring-2 ring-primary/20 bg-primary-tint/20'
                    : 'border-outline-variant hover:border-primary/60 hover:shadow-md'
                } ${isDragged ? 'opacity-40 scale-95' : ''}`}
              >
                <div
                  className="flex items-center justify-between w-full mb-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <GripVertical className="w-3.5 h-3.5 text-outline" />
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectPage(pageIdx)}
                      className="w-4 h-4 rounded accent-primary cursor-pointer"
                    />
                    <span className="text-xs font-bold text-on-surface">পৃষ্ঠা {pageNum}</span>
                  </label>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onRotatePage(pageIdx, false)}
                      className="p-1 hover:text-primary text-on-surface-variant hover:bg-primary-tint rounded-full transition"
                      title="বামে ৯০° ঘোরান"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onRotatePage(pageIdx, true)}
                      className="p-1 hover:text-primary text-on-surface-variant hover:bg-primary-tint rounded-full transition"
                      title="ডানে ৯০° ঘোরান"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="w-full h-52 bg-surface-container rounded-xl border border-outline-variant/60 flex items-center justify-center overflow-hidden relative">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={`পৃষ্ঠা ${pageNum}`}
                      className="max-h-full max-w-full object-contain pointer-events-none"
                    />
                  ) : (
                    <div className="text-xs text-outline">লোড হচ্ছে...</div>
                  )}
                </div>

                <div
                  className="flex items-center justify-between w-full pt-2 px-1 border-t border-surface-container mt-2 text-on-surface-variant"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onMovePage(pageIdx, pageIdx - 1)}
                      disabled={pageIdx === 0}
                      className="p-1 hover:text-primary hover:bg-primary-tint rounded-full disabled:opacity-25 transition"
                      title="বামে নিন"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onMovePage(pageIdx, pageIdx + 1)}
                      disabled={pageIdx === pageCount - 1}
                      className="p-1 hover:text-primary hover:bg-primary-tint rounded-full disabled:opacity-25 transition"
                      title="ডানে নিন"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => onDeletePage(pageIdx)}
                    disabled={pageCount <= 1}
                    className="p-1 hover:text-error hover:bg-error-container rounded-full disabled:opacity-25 transition"
                    title="পৃষ্ঠা মুছে ফেলুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
