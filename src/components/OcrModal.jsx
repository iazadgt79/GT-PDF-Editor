import React, { useState } from 'react';
import { X, ScanText, Copy, Check, Loader2, PlusCircle } from 'lucide-react';
import { runOcrOnPage } from '../utils/pdfEngine';

export default function OcrModal({ isOpen, onClose, pdfProxy, currentPage, onInsertTextToPage }) {
  const [lang, setLang] = useState('ben+eng');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleRunOcr = async () => {
    setIsRunning(true);
    setProgress(5);
    setStatusText('OCR ইঞ্জিন চালু হচ্ছে...');
    try {
      const text = await runOcrOnPage(pdfProxy, currentPage, lang, (pct, status) => {
        setProgress(pct);
        setStatusText(status || 'প্রসেস হচ্ছে...');
      });
      setExtractedText(text || 'কোনো লেখা পাওয়া যায়নি।');
    } catch (err) {
      alert('OCR চালাতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopy = () => {
    if (!extractedText) return;
    navigator.clipboard.writeText(extractedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-2xl shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <ScanText className="w-5 h-5 text-amber-400" />
            <span>বাংলা ও ইংরেজি OCR (পৃষ্ঠা {currentPage})</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-400 bg-slate-900/60 border border-slate-700/60 px-3 py-2 rounded-lg">
          💡 নোট: প্রথমবার কোনো ভাষায় OCR চালালে ভাষা-ডেটা একবার ডাউনলোড হয়ে লোকালি ক্যাশ হবে; এরপর থেকে অফলাইনেই চলবে।
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-300 font-semibold">ভাষা নির্বাচন:</label>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              disabled={isRunning}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            >
              <option value="ben+eng">বাংলা + ইংরেজি (Bangla + English)</option>
              <option value="ben">শুধু বাংলা (Bangla)</option>
              <option value="eng">শুধু ইংরেজি (English)</option>
            </select>
          </div>

          <button
            onClick={handleRunOcr}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-lg disabled:opacity-50"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanText className="w-4 h-4" />}
            <span>{isRunning ? 'স্ক্যান হচ্ছে...' : 'টেক্সট এক্সট্র্যাক্ট করুন'}</span>
          </button>
        </div>

        {isRunning && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-amber-300">
              <span>{statusText}</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 transition-all duration-200" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <textarea
          rows={10}
          value={extractedText}
          onChange={(e) => setExtractedText(e.target.value)}
          placeholder="স্ক্যান করা পৃষ্ঠার লেখা এখানে দেখাবে। আপনি এটি এডিট বা কপি করতে পারবেন..."
          className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-slate-100 outline-none focus:border-amber-500 font-sans leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 pt-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={!extractedText}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-white disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'কপি হয়েছে!' : 'টেক্সট কপি করুন'}</span>
            </button>
            {onInsertTextToPage && (
              <button
                onClick={() => {
                  onInsertTextToPage(extractedText);
                  onClose();
                }}
                disabled={!extractedText}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold disabled:opacity-40"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>পেজে টেক্সট বক্স হিসেবে বসান</span>
              </button>
            )}
          </div>
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
}
