import React, { useState } from 'react';
import { X, Scissors, Check, FileCheck } from 'lucide-react';
import { parsePageRanges } from '../utils/pdfEngine';

export default function SplitModal({
  isOpen,
  onClose,
  pageCount,
  onExtractRange,
  onSplitAllPages
}) {
  const [mode, setMode] = useState('range'); // 'range' | 'all'
  const [rangeInput, setRangeInput] = useState(`1-${Math.min(pageCount, 3)}`);

  if (!isOpen) return null;

  const parsedIndices = parsePageRanges(rangeInput, pageCount);
  const selectedCount = parsedIndices.length;

  const handleConfirm = () => {
    if (mode === 'range') {
      if (!selectedCount) {
        alert('অনুগ্রহ করে সঠিক পেজ রেঞ্জ লিখুন (যেমন: 1-3, 5)।');
        return;
      }
      onExtractRange(parsedIndices);
      onClose();
    } else {
      onSplitAllPages();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
          <div className="flex items-center gap-2.5 font-bold text-lg text-white">
            <div className="w-8 h-8 rounded-lg bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Scissors className="w-4 h-4" />
            </div>
            <span>পিডিএফ স্প্লিট ও এক্সট্র্যাক্ট (Split PDF)</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Options */}
        <div className="space-y-3">
          <label
            onClick={() => setMode('range')}
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
              mode === 'range'
                ? 'border-purple-500 bg-purple-950/20 shadow-md'
                : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
            }`}
          >
            <input
              type="radio"
              name="splitMode"
              checked={mode === 'range'}
              onChange={() => setMode('range')}
              className="mt-0.5 text-purple-600 focus:ring-purple-500 cursor-pointer"
            />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                নির্দিষ্ট পেজ রেঞ্জ এক্সট্র্যাক্ট করুন (Custom Range)
              </div>
              <div className="text-xs text-slate-400">
                পছন্দের পৃষ্ঠাগুলো নিয়ে ১টি নতুন পিডিএফ ফাইল তৈরি করবে।
              </div>
            </div>
          </label>

          <label
            onClick={() => setMode('all')}
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
              mode === 'all'
                ? 'border-purple-500 bg-purple-950/20 shadow-md'
                : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
            }`}
          >
            <input
              type="radio"
              name="splitMode"
              checked={mode === 'all'}
              onChange={() => setMode('all')}
              className="mt-0.5 text-purple-600 focus:ring-purple-500 cursor-pointer"
            />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                প্রতিটি পৃষ্ঠা আলাদা করুন (Split All Pages)
              </div>
              <div className="text-xs text-slate-400">
                ডকুমেন্টের প্রতিটি পৃষ্ঠাকে একক একক পিডিএফে ভাগ করে সংরক্ষণ করবে।
              </div>
            </div>
          </label>
        </div>

        {/* Range Input Field */}
        {mode === 'range' && (
          <div className="bg-slate-900/80 border border-slate-700/80 rounded-xl p-4 space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">
              পৃষ্ঠা নম্বর বা রেঞ্জ লিখুন (মোট পৃষ্ঠা: {pageCount})
            </label>
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="উদাহরণ: 1-3, 5, 8-10"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono outline-none focus:border-purple-500 transition"
            />
            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>
                শনাক্তকৃত পৃষ্ঠা:{' '}
                <b className="text-purple-400">
                  {selectedCount ? parsedIndices.map((i) => i + 1).join(', ') : 'কোনোটি নয়'}
                </b>
              </span>
              <span>মোট: {selectedCount}টি পৃষ্ঠা</span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-700 pt-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-700 transition"
          >
            বাতিল
          </button>
          <button
            onClick={handleConfirm}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/30 transition active:scale-95"
          >
            <Check className="w-4 h-4" />
            <span>স্প্লিট শুরু করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
