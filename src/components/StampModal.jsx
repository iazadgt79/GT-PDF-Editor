import React, { useState } from 'react';
import { X, Stamp, Check } from 'lucide-react';
import { renderStampToPng } from '../utils/pdfEngine';

export default function StampModal({ isOpen, onClose, onSelectStamp }) {
  const [customText, setCustomText] = useState('');
  const [customColor, setCustomColor] = useState('#dc2626');
  const [includeDate, setIncludeDate] = useState(true);

  if (!isOpen) return null;

  const today = new Date().toLocaleDateString('en-GB');
  const presets = [
    { label: 'APPROVED', color: '#059669' },
    { label: 'CONFIDENTIAL', color: '#dc2626' },
    { label: 'PAID', color: '#2563eb' },
    { label: 'DRAFT', color: '#d97706' },
    { label: 'URGENT', color: '#e11d48' },
    { label: 'অনুমোদিত', color: '#059669' },
    { label: 'গোপনীয়', color: '#dc2626' },
    { label: 'পরিশোধিত', color: '#2563eb' }
  ];

  const handlePick = (label, color) => {
    const dataUrl = renderStampToPng(label, color, includeDate ? today : '');
    onSelectStamp(dataUrl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Stamp className="w-5 h-5 text-rose-400" />
            <span>স্ট্যাম্প নির্বাচন করুন (Stamps)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDate}
            onChange={(e) => setIncludeDate(e.target.checked)}
            className="rounded accent-rose-500"
          />
          <span>স্ট্যাম্পে আজকের তারিখ ({today}) যুক্ত করুন</span>
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {presets.map((p) => (
            <button
              key={p.label}
              onClick={() => handlePick(p.label, p.color)}
              className="p-2.5 rounded-xl bg-white hover:scale-105 transition shadow flex flex-col items-center justify-center border-2"
              style={{ borderColor: p.color, color: p.color }}
            >
              <span className="font-black text-xs tracking-wide">{p.label}</span>
              {includeDate && <span className="text-[9px] font-semibold opacity-80 mt-0.5">{today}</span>}
            </button>
          ))}
        </div>

        <div className="border-t border-slate-700 pt-3 space-y-2">
          <label className="text-xs font-semibold text-slate-300">অথবা কাস্টম স্ট্যাম্প তৈরি করুন:</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="কাস্টম লেখা লিখুন..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
            />
            <input
              type="color"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              className="w-9 h-9 rounded cursor-pointer bg-transparent border-0"
            />
            <button
              onClick={() => customText.trim() && handlePick(customText.trim(), customColor)}
              disabled={!customText.trim()}
              className="flex items-center gap-1 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>বসান</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
