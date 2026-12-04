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
    <aside className="w-60 bg-surface-container-low border-r border-outline-variant flex flex-col h-full select-none">
      <div className="p-3 border-b border-outline-variant bg-surface-container-lowest flex items-center justify-between">
        <span className="text-xs font-title font-semibold text-on-surface">
          পৃষ্ঠা তালিকা ({pageCount})
        </span>
        <button
          onClick={onMergeClick}
          className="flex items-center gap-1 text-[11px] font-semibold text-on-primary-tint bg-primary-tint hover:bg-surface-variant px-2.5 py-1 rounded-full transition"
          title="অন্য একটি পিডিএফ ফাইল মার্জ / যুক্ত করুন"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>মার্জ</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum, idx) => {
          const isActive = currentPage === pageNum;
          return (
            <div
              key={pageNum}
              onClick={() => onSelectPage(pageNum)}
              className={`group relative rounded-xl border-2 transition p-2 cursor-pointer flex flex-col items-center bg-surface-container-lowest hover:border-primary/60 ${
                isActive ? 'border-primary shadow-md' : 'border-outline-variant'
              }`}
            >
              <div className="w-full h-36 bg-surface-container rounded-lg border border-outline-variant/50 flex items-center justify-center overflow-hidden mb-2 relative">
                {thumbnails[pageNum] ? (
                  <img
                    src={thumbnails[pageNum]}
                    alt={`পৃষ্ঠা ${pageNum}`}
                    className="max-h-full max-w-full object-contain pointer-events-none"
                  />
                ) : (
                  <div className="text-xs text-outline">পৃষ্ঠা {pageNum}</div>
                )}

                <div className="absolute top-1.5 left-1.5 bg-primary text-on-primary font-label text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                  {pageNum}
                </div>
              </div>

              <div
                className="flex items-center justify-between w-full pt-1.5 px-1 text-on-surface-variant border-t border-surface-container"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onRotatePage(idx, true)}
                    className="p-1 hover:text-primary hover:bg-primary-tint rounded-full transition"
                    title="ডানে ৯০° ঘোরান"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onRotatePage(idx, false)}
                    className="p-1 hover:text-primary hover:bg-primary-tint rounded-full transition"
                    title="বামে ৯০° ঘোরান"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => onMovePage(idx, idx - 1)}
                    disabled={idx === 0}
                    className="p-1 hover:text-primary hover:bg-primary-tint rounded-full disabled:opacity-30 transition"
                    title="উপরে নিন"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onMovePage(idx, idx + 1)}
                    disabled={idx === pageCount - 1}
                    className="p-1 hover:text-primary hover:bg-primary-tint rounded-full disabled:opacity-30 transition"
                    title="নিচে নিন"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeletePage(idx)}
                    disabled={pageCount <= 1}
                    className="p-1 hover:text-error hover:bg-error-container rounded-full disabled:opacity-30 transition ml-0.5"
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
