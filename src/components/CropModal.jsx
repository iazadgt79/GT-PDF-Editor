import React, { useState } from 'react';
import { X, Crop, Check, RotateCcw } from 'lucide-react';

export default function CropModal({ isOpen, onClose, currentPage, pageCount, previewThumb, onApply }) {
  const [topPct, setTopPct] = useState(5);
  const [bottomPct, setBottomPct] = useState(5);
  const [leftPct, setLeftPct] = useState(5);
  const [rightPct, setRightPct] = useState(5);
  const [scope, setScope] = useState('all'); // 'all' | 'current'

  if (!isOpen) return null;

  const handleReset = () => {
    setTopPct(0);
    setBottomPct(0);
    setLeftPct(0);
    setRightPct(0);
  };

  const handleConfirm = () => {
    if (topPct === 0 && bottomPct === 0 && leftPct === 0 && rightPct === 0) {
      return;
    }
    onApply({
      topPct,
      bottomPct,
      leftPct,
      rightPct,
      scope,
      pageIndex: Math.max(0, (currentPage || 1) - 1)
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-xl shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Crop className="w-5 h-5 text-cyan-400" />
            <span>পিডিএফ ক্রপ করুন (Crop PDF)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
          {/* Visual Crop Preview */}
          <div className="bg-slate-950 rounded-xl border border-slate-700 p-4 flex items-center justify-center min-h-[240px]">
            <div className="relative inline-block overflow-hidden rounded shadow-xl bg-white max-h-[220px]">
              {previewThumb ? (
                <img src={previewThumb} alt="Page Preview" className="max-h-[220px] w-auto block select-none" />
              ) : (
                <div className="w-36 h-48 bg-white flex items-center justify-center text-slate-400 text-xs">
                  পৃষ্ঠা {currentPage}
                </div>
              )}
              {/* Shaded Crop Areas */}
              <div className="absolute top-0 left-0 right-0 bg-black/55 pointer-events-none" style={{ height: `${topPct}%` }} />
              <div className="absolute bottom-0 left-0 right-0 bg-black/55 pointer-events-none" style={{ height: `${bottomPct}%` }} />
              <div
                className="absolute left-0 bg-black/55 pointer-events-none"
                style={{ top: `${topPct}%`, bottom: `${bottomPct}%`, width: `${leftPct}%` }}
              />
              <div
                className="absolute right-0 bg-black/55 pointer-events-none"
                style={{ top: `${topPct}%`, bottom: `${bottomPct}%`, width: `${rightPct}%` }}
              />
              {/* Active Crop Frame */}
              <div
                className="absolute border-2 border-cyan-400 border-dashed pointer-events-none"
                style={{
                  top: `${topPct}%`,
                  bottom: `${bottomPct}%`,
                  left: `${leftPct}%`,
                  right: `${rightPct}%`
                }}
              />
            </div>
          </div>

          {/* Sliders & Scope */}
          <div className="space-y-3">
            {[
              { label: 'উপর থেকে (Top)', val: topPct, set: setTopPct },
              { label: 'নিচ থেকে (Bottom)', val: bottomPct, set: setBottomPct },
              { label: 'বাম থেকে (Left)', val: leftPct, set: setLeftPct },
              { label: 'ডান থেকে (Right)', val: rightPct, set: setRightPct }
            ].map((s) => (
              <div key={s.label}>
                <label className="text-xs text-slate-300 flex justify-between mb-1">
                  <span>{s.label}</span>
                  <span className="font-mono text-cyan-400">{s.val}%</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="40"
                  step="1"
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            ))}

            <div className="pt-1 space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">প্রয়োগ ক্ষেত্র (Apply To):</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`py-1.5 rounded-lg text-xs border font-semibold ${
                    scope === 'all' ? 'bg-cyan-600 border-cyan-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  সব পৃষ্ঠা ({pageCount})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('current')}
                  className={`py-1.5 rounded-lg text-xs border font-semibold ${
                    scope === 'current' ? 'bg-cyan-600 border-cyan-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  শুধু পৃষ্ঠা {currentPage}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-700 pt-3">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>রিসেট</span>
          </button>

          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
              বাতিল
            </button>
            <button
              onClick={handleConfirm}
              disabled={topPct === 0 && bottomPct === 0 && leftPct === 0 && rightPct === 0}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              <span>ক্রপ প্রয়োগ করুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
