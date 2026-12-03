import React, { useState } from 'react';
import { X, Minimize2, Loader2, CheckCircle2, Download } from 'lucide-react';
import { compressPdfDoc } from '../utils/pdfEngine';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CompressModal({ isOpen, onClose, pdfBytes, fileName, onApplyCompressed, onSaveCompressed }) {
  const [level, setLevel] = useState('medium');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const levels = [
    { id: 'low', title: 'কম কম্প্রেশন (উচ্চ মান)', desc: 'ছবির মান প্রায় অক্ষুণ্ণ থাকবে, মাঝারি সাইজ কমবে।' },
    { id: 'medium', title: 'মাঝারি (রেকমেন্ডেড)', desc: 'মান ও ফাইল সাইজের সেরা ব্যালেন্স — ইমেইল ও আপলোডের জন্য আদর্শ।' },
    { id: 'high', title: 'সর্বোচ্চ কম্প্রেশন', desc: 'সর্বনিম্ন ফাইল সাইজ (৫০–৮০% পর্যন্ত কমতে পারে)।' }
  ];

  const handleCompress = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    setProgress(5);
    setResult(null);
    try {
      const res = await compressPdfDoc(pdfBytes, level, (pct) => setProgress(pct));
      setResult(res);
    } catch (err) {
      alert('কম্প্রেস করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const savedPercent = result
    ? Math.max(0, Math.round(((result.originalSize - result.compressedSize) / result.originalSize) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Minimize2 className="w-5 h-5 text-emerald-400" />
            <span>পিডিএফ কম্প্রেস করুন (Compress PDF)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs text-slate-400 flex items-center justify-between bg-slate-900/70 px-3 py-2 rounded-lg border border-slate-700">
          <span className="truncate max-w-[260px] text-slate-200 font-medium">{fileName}</span>
          <span>বর্তমান সাইজ: <b className="text-amber-300">{formatBytes(pdfBytes?.byteLength)}</b></span>
        </div>

        <div className="space-y-2">
          {levels.map((l) => (
            <div
              key={l.id}
              onClick={() => { setLevel(l.id); setResult(null); }}
              className={`p-3 rounded-xl border cursor-pointer transition ${
                level === l.id
                  ? 'border-emerald-500 bg-emerald-950/30'
                  : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold text-sm text-white">{l.title}</div>
              <div className="text-xs text-slate-400 mt-0.5">{l.desc}</div>
            </div>
          ))}
        </div>

        {isProcessing && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> কম্প্রেস করা হচ্ছে...</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all duration-200" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <p className="text-[11px] text-slate-400 bg-slate-900/50 border border-slate-700/60 px-3 py-2 rounded-lg">
          💡 নোট: কম্প্রেশন ছবি-সমৃদ্ধ পিডিএফে সবচেয়ে ভালো কাজ করে। এটি পৃষ্ঠাগুলোকে অপ্টিমাইজড ইমেজে রূপান্তর (rasterize) করে।
        </p>

        {result && (
          <div
            className={`rounded-xl p-3.5 space-y-2 border ${
              result.isLarger
                ? 'bg-amber-950/40 border-amber-500/50'
                : 'bg-emerald-950/40 border-emerald-500/40'
            }`}
          >
            <div
              className={`flex items-center gap-2 font-bold text-sm ${
                result.isLarger ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {result.isLarger
                  ? 'সতর্কতা: এই টেক্সট-ভিত্তিক ফাইলের সাইজ কমেনি, বরং বেড়েছে! মূল ফাইলটিই রাখুন।'
                  : 'কম্প্রেশন সম্পন্ন হয়েছে!'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-slate-900/80 p-2 rounded-lg">
                <div className="text-slate-400">আগে</div>
                <div className="font-bold text-slate-200">{formatBytes(result.originalSize)}</div>
              </div>
              <div className="bg-slate-900/80 p-2 rounded-lg">
                <div className="text-slate-400">এখন</div>
                <div className={`font-bold ${result.isLarger ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {formatBytes(result.compressedSize)}
                </div>
              </div>
              <div className="bg-slate-900/80 p-2 rounded-lg">
                <div className="text-slate-400">পরিবর্তন</div>
                <div className="font-bold text-amber-300">
                  {result.isLarger ? 'কমেনি' : `-${savedPercent}%`}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বন্ধ করুন
          </button>
          {!result ? (
            <button
              onClick={handleCompress}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg disabled:opacity-50"
            >
              <Minimize2 className="w-4 h-4" />
              <span>কম্প্রেস শুরু করুন</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  onApplyCompressed(result.bytes);
                  onClose();
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-700 hover:bg-slate-600 text-white"
              >
                এডিটরে লোড করুন
              </button>
              <button
                onClick={() => {
                  onSaveCompressed(result.bytes);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>কম্প্রেসড ফাইল সেভ করুন</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
