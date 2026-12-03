import React, { useState } from 'react';
import { Lock, X, Unlock } from 'lucide-react';

export default function PasswordPromptModal({ isOpen, fileName, errorMsg, onSubmit, onCancel }) {
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password) return;
    onSubmit(password);
    setPassword('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 text-slate-100"
      >
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Lock className="w-5 h-5 text-amber-400" />
            <span>পাসওয়ার্ড-প্রোটেক্টেড পিডিএফ</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          <b className="text-white">{fileName}</b> ফাইলটি পাসওয়ার্ড দিয়ে লক করা। খোলার জন্য পাসওয়ার্ড দিন:
        </p>

        {errorMsg && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-700/60 px-3 py-2 rounded-lg">
            {errorMsg}
          </div>
        )}

        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="পাসওয়ার্ড লিখুন..."
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
        />

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={!password}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-lg disabled:opacity-40"
          >
            <Unlock className="w-4 h-4" />
            <span>আনলক করে খুলুন</span>
          </button>
        </div>
      </form>
    </div>
  );
}
