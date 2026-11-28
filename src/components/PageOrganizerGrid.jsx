import React, { useState } from 'react';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CheckSquare,
  Square,
  Scissors,
  Download,
  ArrowLeft,
  Save
} from 'lucide-react';

export default function PageOrganizerGrid({
  pageCount,
  thumbnails = {},
  onRotatePage,
  onDeletePage,
  onMovePage,
  onDeleteMultiplePages,
  onExtractPages,
  onOpenSplitModal,
  onBackToEditor,
  onSaveCurrentDoc
}) {
  const [selectedPages, setSelectedPages] = useState(new Set());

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
    if (
      window.confirm(
        `আপনি কি নিশ্চিত যে নির্বাচিত ${selectedPages.size}টি পৃষ্ঠা মুছে ফেলতে চান?`
      )
    ) {
      onDeleteMultiplePages(Array.from(selectedPages));
      setSelectedPages(new Set());
    }
  };

  const handleBatchExtract = () => {
    if (selectedPages.size === 0) {
      alert('প্রথমে অন্তত একটি পৃষ্ঠা নির্বাচন করুন।');
      return;
    }
    onExtractPages(Array.from(selectedPages).sort((a, b) => a - b));
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950 overflow-hidden select-none">
      {/* Top Header & Batch Action Bar */}
      <div className="bg-slate-900 border-b border-slate-800 p-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-md z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToEditor}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white border border-slate-700 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>এডিটরে ফিরে যান</span>
          </button>
          <div className="h-4 w-px bg-slate-700 hidden sm:block" />
          <h2 className="text-sm font-bold text-white hidden sm:block">
            ভিজ্যুয়াল পেজ অর্গানাইজার ({pageCount}টি পৃষ্ঠা)
          </h2>
        </div>

        {/* Batch Operations */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 transition"
          >
            {selectedPages.size === pageCount ? (
              <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
            <span>
              {selectedPages.size === pageCount ? 'সব আনসিলেক্ট' : 'সব সিলেক্ট'}
            </span>
          </button>

          {selectedPages.size > 0 && (
            <>
              <button
                onClick={handleBatchExtract}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white shadow-lg shadow-purple-600/30 transition"
                title="নির্বাচিত পৃষ্ঠাগুলো দিয়ে নতুন পিডিএফ তৈরি করুন"
              >
                <Download className="w-3.5 h-3.5" />
                <span>সিলেক্টেড এক্সট্র্যাক্ট ({selectedPages.size})</span>
              </button>

              <button
                onClick={handleBatchDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-xs font-semibold text-white shadow transition"
                title="নির্বাচিত পৃষ্ঠাগুলো মুছে ফেলুন"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ডিলিট ({selectedPages.size})</span>
              </button>
            </>
          )}

          <button
            onClick={onOpenSplitModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow transition"
            title="রেঞ্জ অনুযায়ী পেজ স্প্লিট করুন"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>পেজ স্প্লিট</span>
          </button>

          <button
            onClick={onSaveCurrentDoc}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg shadow-emerald-600/30 transition"
            title="পরিবর্তনগুলো সংরক্ষণ করুন"
          >
            <Save className="w-3.5 h-3.5" />
            <span>সেভ করুন</span>
          </button>
        </div>
      </div>

      {/* Grid Container */}
      <div className="flex-1 overflow-y-auto p-6 sm:p-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {Array.from({ length: pageCount }, (_, i) => i).map((pageIdx) => {
            const pageNum = pageIdx + 1;
            const isSelected = selectedPages.has(pageIdx);
            const thumbUrl = thumbnails[pageNum];

            return (
              <div
                key={pageNum}
                onClick={() => toggleSelectPage(pageIdx)}
                className={`group relative rounded-2xl border-2 transition-all duration-150 p-2.5 flex flex-col items-center bg-slate-900 shadow-lg cursor-pointer hover:-translate-y-1 ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/50 bg-slate-850'
                    : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                {/* Header checkbox & page number badge */}
                <div
                  className="flex items-center justify-between w-full mb-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectPage(pageIdx)}
                      className="w-4 h-4 rounded text-blue-600 bg-slate-800 border-slate-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-300">
                      পৃষ্ঠা {pageNum}
                    </span>
                  </label>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onRotatePage(pageIdx, false)}
                      className="p-1 hover:text-blue-400 text-slate-400 hover:bg-slate-800 rounded transition"
                      title="বামে ৯০° ঘোরান"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onRotatePage(pageIdx, true)}
                      className="p-1 hover:text-blue-400 text-slate-400 hover:bg-slate-800 rounded transition"
                      title="ডানে ৯০° ঘোরান"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Page Thumbnail Preview */}
                <div className="w-full h-52 bg-slate-950 rounded-xl border border-slate-800/80 flex items-center justify-center overflow-hidden relative shadow-inner">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={`পৃষ্ঠা ${pageNum}`}
                      className="max-h-full max-w-full object-contain pointer-events-none"
                    />
                  ) : (
                    <div className="text-xs text-slate-500">লোড হচ্ছে...</div>
                  )}

                  {isSelected && (
                    <div className="absolute inset-0 bg-blue-600/10 border-2 border-blue-500 rounded-xl pointer-events-none" />
                  )}
                </div>

                {/* Bottom Page Actions: Move Left/Right, Delete */}
                <div
                  className="flex items-center justify-between w-full pt-2.5 px-1 border-t border-slate-800 mt-2 text-slate-400"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onMovePage(pageIdx, pageIdx - 1)}
                      disabled={pageIdx === 0}
                      className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded disabled:opacity-20 disabled:hover:bg-transparent transition"
                      title="বামে / আগে নিন"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onMovePage(pageIdx, pageIdx + 1)}
                      disabled={pageIdx === pageCount - 1}
                      className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded disabled:opacity-20 disabled:hover:bg-transparent transition"
                      title="ডানে / পরে নিন"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => onDeletePage(pageIdx)}
                    disabled={pageCount <= 1}
                    className="p-1 hover:text-red-400 hover:bg-slate-800 rounded disabled:opacity-20 disabled:hover:bg-transparent transition"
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
