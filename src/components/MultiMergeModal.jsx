import React, { useState, useRef, useEffect } from 'react';
import { X, Files, Plus, ArrowUp, ArrowDown, Trash2, Check } from 'lucide-react';
import { mergeMultiplePdfDocuments } from '../utils/pdfEngine';

export default function MultiMergeModal({ isOpen, onClose, initialFile, onMerged }) {
  const [queue, setQueue] = useState([]);
  const [isMerging, setIsMerging] = useState(false);
  const fileInputRef = useRef(null);
  const wasOpenRef = useRef(false);

  // Only initialize queue on closed -> open transition so parent re-renders never wipe user-added files
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setQueue(initialFile ? [initialFile] : []);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialFile]);

  if (!isOpen) return null;

  const handleAddFiles = async () => {
    if (window.electronAPI && window.electronAPI.openMultiplePdfsDialog) {
      const files = await window.electronAPI.openMultiplePdfsDialog();
      if (files && files.length) {
        setQueue((prev) => [
          ...prev,
          ...files.map((f, idx) => ({
            id: `m_${Date.now()}_${idx}`,
            name: f.fileName,
            size: f.size,
            bytes: new Uint8Array(f.buffer)
          }))
        ]);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleBrowserFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    const loaded = await Promise.all(
      files.map(async (f, idx) => ({
        id: `m_${Date.now()}_${idx}`,
        name: f.name,
        size: f.size,
        bytes: new Uint8Array(await f.arrayBuffer())
      }))
    );
    setQueue((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= queue.length) return;
    setQueue((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeItem = (id) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (queue.length < 2) {
      alert('মার্জ করার জন্য অন্তত ২টি পিডিএফ ফাইল যুক্ত করুন।');
      return;
    }
    setIsMerging(true);
    try {
      const mergedBytes = await mergeMultiplePdfDocuments(queue.map((q) => q.bytes));
      onMerged(mergedBytes, `merged_${queue.length}_files.pdf`);
      onClose();
    } catch (err) {
      alert('মার্জ করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Files className="w-5 h-5 text-amber-400" />
            <span>একাধিক পিডিএফ মার্জ করুন (Multi-Merge)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleBrowserFiles}
          accept="application/pdf"
          multiple
          className="hidden"
        />

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">
            মোট ফাইল: <b className="text-white">{queue.length}টি</b> (উপর থেকে নিচের ক্রমে জোড়া লাগবে)
          </span>
          <button
            onClick={handleAddFiles}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>পিডিএফ যোগ করুন</span>
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto space-y-2 bg-slate-900/70 p-2.5 rounded-xl border border-slate-700/80 min-h-[140px]">
          {queue.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-slate-500 text-xs">
              <span>কোনো ফাইল যোগ করা হয়নি। উপরে 'পিডিএফ যোগ করুন' চাপুন।</span>
            </div>
          ) : (
            queue.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-5 h-5 rounded-full bg-amber-600/20 text-amber-400 text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xs text-slate-200 truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-slate-700 disabled:opacity-30"
                    title="উপরে নিন"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === queue.length - 1}
                    className="p-1 rounded hover:bg-slate-700 disabled:opacity-30"
                    title="নিচে নিন"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="p-1 rounded hover:bg-red-900/50 text-red-400"
                    title="বাদ দিন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            onClick={handleMerge}
            disabled={queue.length < 2 || isMerging}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-lg disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>{isMerging ? 'মার্জ হচ্ছে...' : `${queue.length}টি ফাইল মার্জ করুন`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
