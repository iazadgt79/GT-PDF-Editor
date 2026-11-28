import React from 'react';
import { RotateCw, RotateCcw, Trash2, ChevronUp, ChevronDown, PlusCircle } from 'lucide-react';

export default function SidebarThumbnails({
  pageCount,
  currentPage,
  onSelectPage,
  onRotatePage,
  onDeletePage,
  onMovePage,
  onMergeClick,
  thumbnails = {}
}) {
  return (
    <aside className="w-64 bg-slate-800/90 border-r border-slate-700/80 flex flex-col h-full select-none">
      <div className="p-3 border-b border-slate-700 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          পৃষ্ঠা তালিকা ({pageCount})
        </span>
        <button
          onClick={onMergeClick}
          className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 bg-blue-950/40 hover:bg-blue-900/50 border border-blue-800/60 px-2 py-1 rounded transition"
          title="অন্য একটি পিডিএফ ফাইল মার্জ / যুক্ত করুন"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>মার্জ করুন</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum, idx) => {
          const isActive = currentPage === pageNum;
          return (
            <div
              key={pageNum}
              onClick={() => onSelectPage(pageNum)}
              className={`group relative rounded-lg border-2 transition p-2 cursor-pointer flex flex-col items-center bg-slate-900/60 hover:border-slate-500 ${
                isActive
                  ? 'border-blue-500 shadow-lg shadow-blue-500/10 bg-slate-900'
                  : 'border-slate-700/70'
              }`}
            >
              {/* Thumbnail Container */}
              <div className="w-full h-36 bg-slate-950/80 rounded border border-slate-800 flex items-center justify-center overflow-hidden mb-2 relative">
                {thumbnails[pageNum] ? (
                  <img
                    src={thumbnails[pageNum]}
                    alt={`পৃষ্ঠা ${pageNum}`}
                    className="max-h-full max-w-full object-contain pointer-events-none"
                  />
                ) : (
                  <div className="text-xs text-slate-500 flex flex-col items-center">
                    <span>পৃষ্ঠা {pageNum}</span>
                  </div>
                )}

                <div className="absolute top-1 left-1 bg-slate-900/80 border border-slate-700 text-[10px] text-slate-300 px-1.5 py-0.5 rounded">
                  {pageNum}
                </div>
              </div>

              {/* Action Toolbar for Page */}
              <div
                className="flex items-center justify-between w-full pt-1 px-1 text-slate-400 border-t border-slate-800"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onRotatePage(idx, true)}
                    className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded transition"
                    title="ডানে ৯০° ঘোরান"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onRotatePage(idx, false)}
                    className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded transition"
                    title="বামে ৯০° ঘোরান"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onMovePage(idx, idx - 1)}
                    disabled={idx === 0}
                    className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded disabled:opacity-30 disabled:hover:bg-transparent transition"
                    title="উপরে নিন"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onMovePage(idx, idx + 1)}
                    disabled={idx === pageCount - 1}
                    className="p-1 hover:text-blue-400 hover:bg-slate-800 rounded disabled:opacity-30 disabled:hover:bg-transparent transition"
                    title="নিচে নিন"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeletePage(idx)}
                    disabled={pageCount <= 1}
                    className="p-1 hover:text-red-400 hover:bg-slate-800 rounded disabled:opacity-30 disabled:hover:bg-transparent transition ml-1"
                    title="পৃষ্ঠা মুছে ফেলুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
