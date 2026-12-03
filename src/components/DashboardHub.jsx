import React, { useState } from 'react';
import {
  FileEdit,
  LayoutGrid,
  Scissors,
  Files,
  Image,
  FilePlus,
  Stamp,
  Hash,
  PenTool,
  Upload,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  Minimize2,
  Lock,
  ScanText,
  Clock,
  FileText,
  Crop,
  EyeOff,
  Camera,
  FileSpreadsheet
} from 'lucide-react';

export default function DashboardHub({
  onSelectTool,
  onOpenPdf,
  onCreateSample,
  hasLoadedPdf,
  fileName,
  recentFiles = [],
  onOpenRecentFile
}) {
  const [filter, setFilter] = useState('all');

  const tools = [
    {
      id: 'editor',
      title: 'পিডিএফ এডিটর',
      category: 'edit',
      badge: 'ড্র্যাগ ও রিসাইজ',
      badgeColor: 'bg-blue-600',
      description: 'টেক্সট এডিট, মাল্টি-লাইন লেখা, ছবি/স্ট্যাম্প ও হোয়াইটআউট।',
      icon: FileEdit,
      color: 'from-blue-600 to-indigo-600',
      shadow: 'shadow-blue-500/20'
    },
    {
      id: 'compress',
      title: 'পিডিএফ কম্প্রেস',
      category: 'optimize',
      badge: 'নতুন',
      badgeColor: 'bg-emerald-600',
      description: 'মান ঠিক রেখে ফাইল সাইজ ৫০–৮০% পর্যন্ত কমান।',
      icon: Minimize2,
      color: 'from-emerald-600 to-green-600',
      shadow: 'shadow-emerald-500/20'
    },
    {
      id: 'organize',
      title: 'পেজ অর্গানাইজার',
      category: 'organize',
      badge: 'ড্র্যাগ ও ড্রপ',
      badgeColor: 'bg-teal-600',
      description: 'ড্র্যাগ করে পেজ সাজান, সব রোটেট, খালি পেজ ও ব্যাচ ডিলিট।',
      icon: LayoutGrid,
      color: 'from-teal-600 to-cyan-600',
      shadow: 'shadow-teal-500/20'
    },
    {
      id: 'crop',
      title: 'পিডিএফ ক্রপ করুন',
      category: 'organize',
      badge: 'নতুন',
      badgeColor: 'bg-cyan-600',
      description: 'সব বা নির্দিষ্ট পৃষ্ঠার অতিরিক্ত মার্জিন কেটে ক্রপ করুন।',
      icon: Crop,
      color: 'from-sky-600 to-cyan-600',
      shadow: 'shadow-cyan-500/20'
    },
    {
      id: 'redact',
      title: 'স্থায়ী রিড্যাক্ট (Redact)',
      category: 'security',
      badge: 'নতুন',
      badgeColor: 'bg-red-600',
      description: 'গোপন তথ্য কালো করে নিচের টেক্সট স্থায়ীভাবে মুছে ফেলুন।',
      icon: EyeOff,
      color: 'from-red-700 to-rose-700',
      shadow: 'shadow-red-500/20'
    },
    {
      id: 'split',
      title: 'পেজ স্প্লিট ও এক্সট্র্যাক্ট',
      category: 'organize',
      badge: 'ZIP এক্সপোর্ট',
      badgeColor: 'bg-purple-600',
      description: 'নির্দিষ্ট পেজ রেঞ্জ (যেমন ১-৩, ৫) বা সব পেজ আলাদা করুন।',
      icon: Scissors,
      color: 'from-purple-600 to-pink-600',
      shadow: 'shadow-purple-500/20'
    },
    {
      id: 'merge',
      title: 'মাল্টি-ফাইল মার্জ',
      category: 'organize',
      badge: 'কিউ ও অর্ডার',
      badgeColor: 'bg-amber-600',
      description: 'একসাথে অনেকগুলো পিডিএফ অর্ডার সাজিয়ে জোড়া দিন।',
      icon: Files,
      color: 'from-amber-600 to-orange-600',
      shadow: 'shadow-amber-500/20'
    },
    {
      id: 'security',
      title: 'পাসওয়ার্ড লক / আনলক',
      category: 'security',
      badge: 'নতুন',
      badgeColor: 'bg-rose-600',
      description: 'পিডিএফে পাসওয়ার্ড লক বসান অথবা লক করা ফাইল আনলক করুন।',
      icon: Lock,
      color: 'from-rose-600 to-red-600',
      shadow: 'shadow-rose-500/20'
    },
    {
      id: 'ocr',
      title: 'বাংলা + ইংরেজি OCR',
      category: 'edit',
      badge: 'Tesseract OCR',
      badgeColor: 'bg-amber-600',
      description: 'স্ক্যান করা বা ছবির পিডিএফ থেকে টেক্সট বের করুন (প্রথমবার ভাষা-ডেটা নামে)।',
      icon: ScanText,
      color: 'from-yellow-600 to-amber-600',
      shadow: 'shadow-amber-500/20'
    },
    {
      id: 'pdf-to-word',
      title: 'PDF to Word',
      category: 'convert',
      badge: 'DOCX',
      badgeColor: 'bg-blue-600',
      description: 'পিডিএফ থেকে এডিটযোগ্য Microsoft Word (.docx) ফাইল তৈরি।',
      icon: FileText,
      color: 'from-blue-600 to-sky-600',
      shadow: 'shadow-blue-500/20'
    },
    {
      id: 'pdf-to-excel',
      title: 'PDF to Excel',
      category: 'convert',
      badge: 'XLSX',
      badgeColor: 'bg-emerald-600',
      description: 'পিডিএফের টেবিল ও ডাটা Microsoft Excel (.xlsx) শিটে রূপান্তর।',
      icon: FileSpreadsheet,
      color: 'from-emerald-600 to-teal-600',
      shadow: 'shadow-emerald-500/20'
    },
    {
      id: 'scan-to-pdf',
      title: 'Scan to PDF',
      category: 'convert',
      badge: 'ক্যামেরা স্ক্যান',
      badgeColor: 'bg-teal-600',
      description: 'ক্যামেরা বা ছবিতে Magic Scan ফিল্টার দিয়ে ঝকঝকে PDF বানান।',
      icon: Camera,
      color: 'from-teal-600 to-emerald-600',
      shadow: 'shadow-teal-500/20'
    },
    {
      id: 'pdf-to-img',
      title: 'PDF to Image',
      category: 'convert',
      badge: 'PNG / ZIP',
      badgeColor: 'bg-cyan-600',
      description: 'পিডিএফের সব পৃষ্ঠা হাই-কোয়ালিটি ছবি (ZIP) হিসেবে এক্সপোর্ট।',
      icon: Image,
      color: 'from-cyan-600 to-blue-600',
      shadow: 'shadow-cyan-500/20'
    },
    {
      id: 'img-to-pdf',
      title: 'Image to PDF',
      category: 'convert',
      badge: 'A4 / মার্জিন',
      badgeColor: 'bg-pink-600',
      description: 'A4/Letter সাইজ ও মার্জিনসহ একাধিক ছবি দিয়ে PDF বানান।',
      icon: FilePlus,
      color: 'from-pink-600 to-rose-600',
      shadow: 'shadow-pink-500/20'
    },
    {
      id: 'watermark',
      title: 'ওয়াটারমার্ক যোগ',
      category: 'security',
      badge: 'টেক্সট / লোগো',
      badgeColor: 'bg-violet-600',
      description: 'টেক্সট, কোম্পানির লোগো ও ৩×৩ মোজাইক জলছাপ বসান।',
      icon: Stamp,
      color: 'from-violet-600 to-purple-600',
      shadow: 'shadow-violet-500/20'
    },
    {
      id: 'page-numbers',
      title: 'পেজ নম্বর যোগ',
      category: 'security',
      badge: 'কাস্টম ফরম্যাট',
      badgeColor: 'bg-indigo-600',
      description: 'বাংলা বা ইংরেজি ফরম্যাটে স্বয়ংক্রিয় পৃষ্ঠা নম্বর বসান।',
      icon: Hash,
      color: 'from-indigo-600 to-blue-600',
      shadow: 'shadow-indigo-500/20'
    },
    {
      id: 'sign',
      title: 'ডিজিটাল স্বাক্ষর',
      category: 'edit',
      badge: 'আঁকুন/টাইপ/ছবি',
      badgeColor: 'bg-teal-600',
      description: 'এঁকে, টাইপ করে বা ছবি আপলোড করে স্বাক্ষর সেভ ও ব্যবহার করুন।',
      icon: PenTool,
      color: 'from-teal-600 to-emerald-600',
      shadow: 'shadow-teal-500/20'
    }
  ];

  const filteredTools = filter === 'all' ? tools : tools.filter((t) => t.category === filter);

  return (
    <div className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-6 sm:p-8 select-none">
      <div className="max-w-6xl mx-auto space-y-7">
        {/* Hero Section */}
        <div className="text-center space-y-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5" />
            <span>GT PDF Editor v2.4 • ১৭টি প্রো টুল • Word/Excel/Scan • বাংলা ইউনিকোড</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            সব পিডিএফ টুল <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">এক জায়গায়</span>
          </h1>
          <p className="text-slate-400 text-sm max-w-2xl mx-auto">
            এডিট, কম্প্রেস, স্প্লিট, মাল্টি-মার্জ, পাসওয়ার্ড প্রোটেকশন এবং বাংলা+ইংরেজি OCR — সবকিছু আপনার কম্পিউটারে সম্পূর্ণ নিরাপদে।
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onOpenPdf}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-600/30 transition transform hover:-translate-y-0.5"
            >
              <Upload className="w-4 h-4" />
              <span>{hasLoadedPdf ? 'নতুন ট্যাবে পিডিএফ ওপেন করুন' : 'পিডিএফ ফাইল ওপেন করুন'}</span>
            </button>
            <button
              onClick={onCreateSample}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm font-medium transition"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>স্যাম্পল ডেমো পেজ তৈরি করুন</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {[
            { id: 'all', label: 'সব টুল (১৭)' },
            { id: 'edit', label: 'এডিট, সাইন ও OCR' },
            { id: 'organize', label: 'পেজ সাজান ও মার্জ' },
            { id: 'optimize', label: 'কম্প্রেস' },
            { id: 'convert', label: 'কনভার্ট' },
            { id: 'security', label: 'সিকিউরিটি ও স্ট্যাম্প' }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setFilter(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition border ${
                filter === cat.id
                  ? 'bg-blue-600 text-white border-blue-500 shadow'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.id}
                onClick={() => onSelectTool(tool.id)}
                className={`group relative bg-slate-800/60 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-500 rounded-2xl p-5 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${tool.shadow} flex flex-col justify-between gap-3`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div
                      className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`${tool.badgeColor} text-white text-[10px] font-bold px-2 py-0.5 rounded-full`}>
                      {tool.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-white font-bold text-sm group-hover:text-blue-400 transition">
                      {tool.title}
                    </h3>
                    <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-[11px] font-semibold text-blue-400 group-hover:text-blue-300 pt-1">
                  <span>চালু করুন</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Files Section */}
        {recentFiles.length > 0 && (
          <div className="bg-slate-800/40 border border-slate-700/70 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-slate-200 font-bold text-sm">
              <Clock className="w-4 h-4 text-blue-400" />
              <span>সাম্প্রতিক ফাইলসমূহ (Recent Files)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recentFiles.map((rf, idx) => (
                <button
                  key={idx}
                  onClick={() => onOpenRecentFile && onOpenRecentFile(rf)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700/60 hover:border-blue-500/50 text-left transition group"
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-200 group-hover:text-white truncate">
                      {rf.fileName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{rf.filePath}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Privacy Footer */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 pb-4">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>আপনার কোনো ফাইল ইন্টারনেটে আপলোড হয় না — সব প্রসেসিং আপনার পিসিতেই সম্পূর্ণ নিরাপদে সম্পন্ন হয়।</span>
        </div>
      </div>
    </div>
  );
}
