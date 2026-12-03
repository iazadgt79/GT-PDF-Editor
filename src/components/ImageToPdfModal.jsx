import React, { useState, useRef } from 'react';
import { X, FilePlus, Plus, Trash2, ArrowUp, ArrowDown, Check } from 'lucide-react';
import { createPdfFromImages } from '../utils/pdfEngine';

export default function ImageToPdfModal({ isOpen, onClose, onCreated }) {
  const [images, setImages] = useState([]); // { id, name, dataUrl }
  const [pageSize, setPageSize] = useState('a4'); // 'a4' | 'letter' | 'fit'
  const [orientation, setOrientation] = useState('portrait'); // 'portrait' | 'landscape'
  const [margin, setMargin] = useState(20); // 0 | 20 | 40
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef(null);

  if (!isOpen) return null;

  const handleFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded = await Promise.all(
      files.map(
        (file, idx) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ id: `img_${Date.now()}_${idx}`, name: file.name, dataUrl: reader.result });
            reader.onerror = reject;
            reader.readAsDataURL(file);
          })
      )
    );
    setImages((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const moveImg = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleCreate = async () => {
    if (!images.length) return;
    setIsCreating(true);
    try {
      const bytes = await createPdfFromImages(
        images.map((i) => i.dataUrl),
        { pageSize, orientation, margin }
      );
      onCreated(bytes, 'converted_images.pdf', images.length);
      setImages([]);
      onClose();
    } catch (err) {
      alert('ছবি থেকে পিডিএফ তৈরি করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-xl shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <FilePlus className="w-5 h-5 text-pink-400" />
            <span>Image to PDF (পেজ সেটআপসহ)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="file"
          ref={inputRef}
          onChange={handleFilesSelected}
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
        />

        {/* Page Layout Settings */}
        <div className="grid grid-cols-3 gap-3 bg-slate-900/70 p-3 rounded-xl border border-slate-700">
          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">পেজ সাইজ</label>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
            >
              <option value="a4">A4 (স্ট্যান্ডার্ড)</option>
              <option value="letter">US Letter</option>
              <option value="fit">ছবির অরিজিনাল মাপ</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">অরিয়েন্টেশন</label>
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value)}
              disabled={pageSize === 'fit'}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none disabled:opacity-40"
            >
              <option value="portrait">লম্বালম্বি (Portrait)</option>
              <option value="landscape">আড়াআড়ি (Landscape)</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">মার্জিন (Margin)</label>
            <select
              value={margin}
              onChange={(e) => setMargin(Number(e.target.value))}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
            >
              <option value={0}>কোনো মার্জিন নয় (0)</option>
              <option value={20}>ছোট মার্জিন (Small)</option>
              <option value={40}>বড় মার্জিন (Big)</option>
            </select>
          </div>
        </div>

        {/* Add Images Header */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">
            নির্বাচিত ছবি: <b className="text-white">{images.length}টি</b>
          </span>
          <button
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold shadow"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ছবি যোগ করুন</span>
          </button>
        </div>

        {/* Image Queue */}
        <div className="max-h-56 overflow-y-auto space-y-2 bg-slate-900/70 p-2.5 rounded-xl border border-slate-700 min-h-[120px]">
          {images.length === 0 ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="h-28 flex flex-col items-center justify-center text-slate-400 text-xs cursor-pointer hover:text-white transition"
            >
              <span>PNG, JPG বা WebP ছবি সিলেক্ট করতে এখানে ক্লিক করুন</span>
            </div>
          ) : (
            images.map((img, idx) => (
              <div
                key={img.id}
                className="flex items-center justify-between gap-2 bg-slate-800 border border-slate-700 px-2.5 py-1.5 rounded-lg"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <img src={img.dataUrl} alt={img.name} className="w-9 h-9 object-cover rounded bg-white flex-shrink-0" />
                  <span className="text-xs text-slate-200 truncate">{idx + 1}. {img.name}</span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => moveImg(idx, -1)} disabled={idx === 0} className="p-1 hover:bg-slate-700 rounded disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => moveImg(idx, 1)} disabled={idx === images.length - 1} className="p-1 hover:bg-slate-700 rounded disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setImages((prev) => prev.filter((i) => i.id !== img.id))}
                    className="p-1 hover:bg-red-900/50 text-red-400 rounded"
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
            onClick={handleCreate}
            disabled={!images.length || isCreating}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-pink-600 hover:bg-pink-500 text-white shadow-lg disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>{isCreating ? 'তৈরি হচ্ছে...' : 'পিডিএফ তৈরি করুন'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
