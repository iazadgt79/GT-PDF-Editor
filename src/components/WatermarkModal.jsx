import React, { useState } from 'react';
import { X, Stamp, Check } from 'lucide-react';

export default function WatermarkModal({ isOpen, onClose, onApply }) {
  const [text, setText] = useState('CONFIDENTIAL');
  const [color, setColor] = useState('#64748b');
  const [opacity, setOpacity] = useState(0.25);
  const [fontSize, setFontSize] = useState(44);
  const [angle, setAngle] = useState(45);
  const [position, setPosition] = useState('center');

  if (!isOpen) return null;

  const presets = ['CONFIDENTIAL', 'DRAFT', 'SAMPLE', 'COPY', 'গোপনীয়', 'খসড়া'];
  const colors = ['#64748b', '#dc2626', '#2563eb', '#059669', '#0f172a', '#d97706'];

  const handleSubmit = () => {
    if (!text.trim()) {
      alert('অনুগ্রহ করে ওয়াটারমার্ক টেক্সট লিখুন।');
      return;
    }
    onApply({ text: text.trim(), color, opacity, fontSize, angle, position });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Stamp className="w-5 h-5 text-violet-400" />
            <span>ওয়াটারমার্ক যোগ করুন (Watermark)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Preview Box */}
        <div className="h-32 bg-white rounded-xl border border-slate-600 relative overflow-hidden flex items-center justify-center">
          <div
            className="font-bold select-none pointer-events-none whitespace-nowrap"
            style={{
              color,
              opacity,
              fontSize: `${Math.min(36, Math.max(14, fontSize * 0.65))}px`,
              transform: `rotate(${-angle}deg)`
            }}
          >
            {text || 'WATERMARK'}
          </div>
          <span className="absolute bottom-1.5 right-2 text-[10px] text-slate-400">লাইভ প্রিভিউ</span>
        </div>

        {/* Text Input & Presets */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300">ওয়াটারমার্ক টেক্সট (বাংলা / ইংরেজি):</label>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="যেমন: CONFIDENTIAL বা গোপনীয়"
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
          />
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setText(p)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-300 flex justify-between mb-1">
              <span>স্বচ্ছতা (Opacity)</span>
              <span className="font-mono text-violet-400">{Math.round(opacity * 100)}%</span>
            </label>
            <input
              type="range"
              min="0.08"
              max="0.9"
              step="0.02"
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
          <div>
            <label className="text-xs text-slate-300 flex justify-between mb-1">
              <span>ফন্ট সাইজ</span>
              <span className="font-mono text-violet-400">{fontSize}px</span>
            </label>
            <input
              type="range"
              min="16"
              max="84"
              step="2"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
        </div>

        {/* Angle, Position, Color */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-300 block mb-1">অ্যাঙ্গেল (Rotation)</label>
            <div className="flex gap-1">
              {[0, 30, 45, -45].map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAngle(a)}
                  className={`flex-1 py-1 rounded text-xs font-mono border ${
                    angle === a ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  {a}°
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-300 block mb-1">অবস্থান (Position)</label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
            >
              <option value="center">মাঝখানে (Center)</option>
              <option value="top">উপরে (Top)</option>
              <option value="bottom">নিচে (Bottom)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-300">রঙ:</span>
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition ${
                color === c ? 'border-white scale-110' : 'border-slate-600'
              }`}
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
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white shadow-lg"
          >
            <Check className="w-4 h-4" />
            <span>সব পৃষ্ঠায় বসান</span>
          </button>
        </div>
      </div>
    </div>
  );
}
