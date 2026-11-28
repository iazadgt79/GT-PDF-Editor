import React, { useState } from 'react';
import { X, Lock, Unlock, ShieldCheck } from 'lucide-react';
import { protectPdfWithPassword, unlockPdfWithPassword } from '../utils/pdfEngine';

export default function SecurityModal({ isOpen, onClose, pdfBytes, fileName, onSaveResult }) {
  const [mode, setMode] = useState('protect'); // 'protect' | 'unlock'
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleProtect = async () => {
    if (!userPassword.trim()) {
      alert('অনুগ্রহ করে ওপেন পাসওয়ার্ড লিখুন।');
      return;
    }
    setIsProcessing(true);
    try {
      const protectedBytes = await protectPdfWithPassword(pdfBytes, {
        userPassword,
        ownerPassword,
        allowPrinting,
        allowCopying
      });
      onSaveResult(protectedBytes, `protected_${fileName || 'doc.pdf'}`, 'পাসওয়ার্ড প্রোটেক্টেড পিডিএফ সফলভাবে তৈরি হয়েছে!');
      setUserPassword('');
      setOwnerPassword('');
      onClose();
    } catch (err) {
      alert('পাসওয়ার্ড প্রোটেক্ট করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnlock = async () => {
    setIsProcessing(true);
    try {
      const unlockedBytes = await unlockPdfWithPassword(pdfBytes, unlockPassword);
      onSaveResult(unlockedBytes, `unlocked_${fileName || 'doc.pdf'}`, 'পিডিএফ আনলক সম্পন্ন হয়েছে!');
      setUnlockPassword('');
      onClose();
    } catch (err) {
      alert('পাসওয়ার্ড সঠিক নয় অথবা আনলক করা সম্ভব হয়নি: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>পিডিএফ সিকিউরিটি (Lock / Unlock)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1 rounded-xl border border-slate-700">
          <button
            onClick={() => setMode('protect')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'protect' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>পাসওয়ার্ড লক</span>
          </button>
          <button
            onClick={() => setMode('unlock')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'unlock' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>আনলক করুন</span>
          </button>
        </div>

        {mode === 'protect' ? (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">ওপেন পাসওয়ার্ড (আবশ্যক):</label>
              <input
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder="গোপন পাসওয়ার্ড লিখুন..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs text-slate-300 block mb-1">ওনার পাসওয়ার্ড (ঐচ্ছিক):</label>
              <input
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="ফাঁকা রাখলে উপরের পাসওয়ার্ডই ব্যবহৃত হবে"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrinting}
                  onChange={(e) => setAllowPrinting(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>প্রিন্ট করার অনুমতি দিন (Allow Printing)</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCopying}
                  onChange={(e) => setAllowCopying(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>টেক্সট কপি করার অনুমতি দিন (Allow Copying)</span>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              বর্তমান পিডিএফ ফাইলের পাসওয়ার্ড দিয়ে আনলক করে নতুন পাসওয়ার্ড-মুক্ত কপি সেভ করুন।
            </p>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">বর্তমান পাসওয়ার্ড:</label>
              <input
                type="password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="পিডিএফের পাসওয়ার্ড লিখুন..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            onClick={mode === 'protect' ? handleProtect : handleUnlock}
            disabled={isProcessing}
            className={`px-5 py-2 rounded-lg text-xs font-bold text-white shadow-lg disabled:opacity-50 ${
              mode === 'protect' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-amber-600 hover:bg-amber-500'
            }`}
          >
            {isProcessing
              ? 'প্রসেস হচ্ছে...'
              : mode === 'protect'
              ? 'লক করে সেভ করুন'
              : 'আনলক করে সেভ করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
