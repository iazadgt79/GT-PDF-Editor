import React from 'react';
import { X, Check, FileCheck } from 'lucide-react';

export default function FormFieldsModal({
  isOpen,
  onClose,
  fields = [],
  formValues = {},
  onChangeValue,
  onSave
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 w-[550px] max-h-[80vh] shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 text-white font-semibold text-lg">
            <FileCheck className="w-5 h-5 text-purple-400" />
            <span>ইন্টারেক্টিভ ফর্ম পূরণ (PDF Form Fields)</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-300">
          এই পিডিএফ ডকুমেন্টে শনাক্ত করা ফর্ম ফিল্ডগুলো নিচে এডিট করুন:
        </p>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[50vh]">
          {fields.map((f, idx) => {
            const currentVal = formValues[f.name] !== undefined ? formValues[f.name] : f.value;
            const isCheckbox = f.type.toLowerCase().includes('checkbox');

            return (
              <div
                key={idx}
                className="bg-slate-900/70 border border-slate-700/80 rounded-lg p-3 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200 truncate">
                    {f.name}
                  </label>
                  <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                    {f.type}
                  </span>
                </div>

                {isCheckbox ? (
                  <label className="flex items-center gap-2 cursor-pointer mt-1">
                    <input
                      type="checkbox"
                      checked={Boolean(currentVal)}
                      onChange={(e) => onChangeValue(f.name, e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 bg-slate-800 border-slate-600 focus:ring-purple-500"
                    />
                    <span className="text-xs text-slate-300">চিহ্নিত করুন (Checked)</span>
                  </label>
                ) : (
                  <input
                    type="text"
                    value={currentVal || ''}
                    onChange={(e) => onChangeValue(f.name, e.target.value)}
                    placeholder="মান লিখুন..."
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-purple-500 transition"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-700 pt-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-700 transition"
          >
            বাতিল
          </button>
          <button
            onClick={() => {
              onSave();
              onClose();
            }}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/20 transition"
          >
            <Check className="w-4 h-4" />
            <span>সংরক্ষণ করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
