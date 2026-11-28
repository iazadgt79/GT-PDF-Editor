import React, { useState } from 'react';
import { X, Hash, Check } from 'lucide-react';

export default function PageNumberModal({ isOpen, onClose, onApply }) {
  const [position, setPosition] = useState('bottom-center');
  const [format, setFormat] = useState('page-total');
  const [fontSize, setFontSize] = useState(11);
  const [startFrom, setStartFrom] = useState(1);
  const [color, setColor] = useState('#475569');

  if (!isOpen) return null;

  const positions = [
    { id: 'top-left', label: 'উপরে বামে' },
    { id: 'top-center', label: 'উপরে মাঝে' },
    { id: 'top-right', label: 'উপরে ডানে' },
    { id: 'bottom-left', label: 'নিচে বামে' },
    { id: 'bottom-center', label: 'নিচে মাঝে' },
    { id: 'bottom-right', label: 'নিচে ডানে' }
  ];

  const handleSubmit = () => {
    onApply({ position, format, fontSize, startFrom, color });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Hash className="w-5 h-5 text-indigo-400" />
            <span>পেজ নম্বর যোগ করুন</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-300 block mb-2">অবস্থান নির্বাচন করুন:</label>
          <div className="grid grid-cols-3 gap-2">
            {positions.map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => setPosition(pos.id)}
                className={`py-2 px-2 rounded-lg text-xs border transition ${
                  position === pos.id
                    ? 'bg-indigo-600 border-indigo-400 text-white font-semibold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-300 block mb-1.5">ফরম্যাট:</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none"
          >
            <option value="page-total">বাংলা: পৃষ্ঠা 1 / 5</option>
            <option value="english">ইংরেজি: Page 1 of 5</option>
            <option value="number-only">শুধু সংখ্যা: 1</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-300 block mb-1">ফন্ট সাইজ (px)</label>
            <input
              type="number"
              min="8"
              max="28"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value) || 11)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-slate-300 block mb-1">শুরুর নম্বর</label>
            <input
              type="number"
              min="1"
              value={startFrom}
              onChange={(e) => setStartFrom(Number(e.target.value) || 1)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-300">রঙ:</span>
          {['#475569', '#0f172a', '#2563eb', '#dc2626'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-slate-600'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg"
          >
            <Check className="w-4 h-4" />
            <span>পেজ নম্বর বসান</span>
          </button>
        </div>
      </div>
    </div>
  );
}
