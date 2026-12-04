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
  Minimize2,
  Lock,
  ScanText,
  Clock,
  FileText,
  Crop,
  EyeOff,
  Camera,
  FileSpreadsheet,
  FileUp
} from 'lucide-react';

export default function DashboardHub({
  onSelectTool,
  onOpenPdf,
  onCreateSample,
  hasLoadedPdf,
  recentFiles = [],
  onOpenRecentFile
}) {
  const [filter, setFilter] = useState('all');

  const featuredTools = [
    {
      id: 'editor',
      title: 'পিডিএফ এডিটর',
      badge: 'ড্র্যাগ ও রিসাইজ',
      description: 'টেক্সট এডিট, মাল্টি-লাইন লেখা, ছবি/স্ট্যাম্প ও হোয়াইটআউট।',
      icon: FileEdit
    },
    {
      id: 'organize',
      title: 'পেজ অর্গানাইজার',
      badge: 'ড্র্যাগ ও ড্রপ',
      description: 'ড্র্যাগ করে পেজ সাজান, সব রোটেট, খালি পেজ ও ব্যাচ ডিলিট।',
      icon: LayoutGrid
    }
  ];

  // Remaining 15 tools arranged in a balanced 5x3 grid
  const directoryTools = [
    {
      id: 'compress',
      title: 'পিডিএফ কমপ্রেস',
      category: 'optimize',
      badge: 'নতুন',
      isNew: true,
      description: 'মান ঠিক রেখে ফাইল সাইজ ৫০–৮০% পর্যন্ত কমান।',
      icon: Minimize2,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'crop',
      title: 'পিডিএফ ক্রপ করুন',
      category: 'organize',
      badge: 'নতুন',
      isNew: true,
      description: 'সব বা নির্দিষ্ট পৃষ্ঠার অতিরিক্ত মার্জিন কেটে ক্রপ করুন।',
      icon: Crop,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'redact',
      title: 'স্থায়ী রিড্যাক্ট (Redact)',
      category: 'security',
      badge: 'নতুন',
      isNew: true,
      description: 'গোপন তথ্য কালো করে নিচের টেক্সট স্থায়ীভাবে মুছে ফেলুন।',
      icon: EyeOff,
      iconStyle: 'bg-error-container text-on-error-container'
    },
    {
      id: 'split',
      title: 'পেজ স্প্লিট ও এক্সট্র্যাক্ট',
      category: 'organize',
      badge: 'ZIP এক্সপোর্ট',
      description: 'নির্দিষ্ট পেজ রেঞ্জ (যেমন ১–৩, ৫) বা সব পেজ আলাদা করুন।',
      icon: Scissors,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'merge',
      title: 'মাল্টি-ফাইল মার্জ',
      category: 'organize',
      badge: 'কিউ ও অর্ডার',
      description: 'একসাথে অনেকগুলো পিডিএফ অর্ডার সাজিয়ে জোড়া দিন।',
      icon: Files,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'security',
      title: 'পাসওয়ার্ড লক / আনলক',
      category: 'security',
      badge: 'নতুন',
      isNew: true,
      description: 'পিডিএফে পাসওয়ার্ড লক বসান অথবা লক করা ফাইল আনলক করুন।',
      icon: Lock,
      iconStyle: 'bg-tertiary-container text-on-tertiary-container'
    },
    {
      id: 'ocr',
      title: 'বাংলা + ইংরেজি OCR',
      category: 'edit',
      badge: 'Tesseract OCR',
      description: 'স্ক্যান করা বা ছবির পিডিএফ থেকে টেক্সট বের করুন (সার্চেবল PDFসহ)।',
      icon: ScanText,
      iconStyle: 'bg-secondary-container text-on-secondary-container'
    },
    {
      id: 'pdf-to-word',
      title: 'PDF to Word',
      category: 'convert',
      badge: 'DOCX',
      description: 'পিডিএফ থেকে এডিটযোগ্য Microsoft Word (.docx) ফাইল তৈরি।',
      icon: FileText,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'pdf-to-excel',
      title: 'PDF to Excel',
      category: 'convert',
      badge: 'XLSX',
      description: 'পিডিএফের টেবিল ও ডাটা Microsoft Excel (.xlsx) শিটে রূপান্তর।',
      icon: FileSpreadsheet,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'scan-to-pdf',
      title: 'Scan to PDF',
      category: 'convert',
      badge: 'ক্যামেরা স্ক্যান',
      description: 'ক্যামেরা বা ছবিতে Magic Scan ফিল্টার দিয়ে ঝকঝকে PDF বানান।',
      icon: Camera,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'pdf-to-img',
      title: 'PDF to Image',
      category: 'convert',
      badge: 'PNG / ZIP',
      description: 'পিডিএফের সব পৃষ্ঠা হাই-কোয়ালিটি ছবি (ZIP) হিসেবে এক্সপোর্ট।',
      icon: Image,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'img-to-pdf',
      title: 'Image to PDF',
      category: 'convert',
      badge: 'A4 / মার্জিন',
      description: 'A4/Letter সাইজ ও মার্জিনসহ একাধিক ছবি দিয়ে PDF বানান।',
      icon: FilePlus,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'watermark',
      title: 'ওয়াটারমার্ক যোগ',
      category: 'security',
      badge: 'টেক্সট / লোগো',
      description: 'টেক্সট, কোম্পানির লোগো ও ৩×৩ মোজাইক জলছাপ বসান।',
      icon: Stamp,
      iconStyle: 'bg-secondary-container text-on-secondary-container'
    },
    {
      id: 'page-numbers',
      title: 'পেজ নম্বর যোগ',
      category: 'organize',
      badge: 'কাস্টম ফরম্যাট',
      description: 'বাংলা বা ইংরেজি ফরম্যাটে স্বয়ংক্রিয় পৃষ্ঠা নম্বর বসান।',
      icon: Hash,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    },
    {
      id: 'sign',
      title: 'ডিজিটাল স্বাক্ষর',
      category: 'edit',
      badge: 'আঁকুন/টাইপ/ছবি',
      description: 'এঁকে, টাইপ করে বা ছবি আপলোড করে স্বাক্ষর সেভ ও ব্যবহার করুন।',
      icon: PenTool,
      iconStyle: 'bg-primary-tint text-on-primary-tint'
    }
  ];

  const filteredTools =
    filter === 'all' ? directoryTools : directoryTools.filter((t) => t.category === filter);

  return (
    <div className="flex-1 overflow-y-auto bg-surface text-on-surface flex flex-col select-none">
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 sm:px-8 py-9 flex flex-col gap-10">
        {/* Compact Studio Hero & Quick Dropzone Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 flex flex-col items-start gap-4">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-tint text-on-primary-tint">
              <ShieldCheck className="w-4 h-4" />
              <span className="font-label text-[11px] font-semibold tracking-wide">
                ১৭টি প্রো টুল · Word/Excel/Scan · বাংলা ইউনিকোড
              </span>
            </div>
            <h1 className="font-display text-3xl lg:text-[40px] lg:leading-[48px] font-bold tracking-tight text-on-surface">
              সব পিডিএফ টুল এক জায়গায়
            </h1>
            <p className="font-body text-[15px] leading-relaxed text-on-surface-variant max-w-prose">
              এডিট, কমপ্রেস, স্প্লিট, মাল্টি-মার্জ, পাসওয়ার্ড প্রোটেকশন এবং বাংলা+ইংরেজি OCR — সবকিছু আপনার কম্পিউটারে সম্পূর্ণ নিরাপদে।
            </p>
          </div>

          {/* Quick Open & Demo Action Card */}
          <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-4 shadow-sm">
            <div
              onClick={onOpenPdf}
              className="border border-dashed border-outline-variant hover:border-primary rounded-xl bg-surface-container-low p-5 flex flex-col items-center text-center gap-2 cursor-pointer transition-colors"
            >
              <div className="w-11 h-11 rounded-full bg-primary-tint text-on-primary-tint flex items-center justify-center">
                <FileUp className="w-5 h-5" />
              </div>
              <p className="font-title text-[16px] font-semibold text-on-surface">
                সরাসরি পিডিএফ ফাইল খুলুন
              </p>
              <p className="font-body text-xs text-on-surface-variant">
                ড্র্যাগ ও ড্রপ করুন অথবা নিচের বাটন থেকে ফাইল বাছুন
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={onOpenPdf}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-semibold text-xs transition-colors shadow-sm"
              >
                <Upload className="w-4 h-4" />
                <span>{hasLoadedPdf ? 'নতুন ট্যাবে ওপেন' : 'পিডিএফ ফাইল ওপেন'}</span>
              </button>
              <button
                onClick={onCreateSample}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low font-semibold text-xs transition-colors"
              >
                <Sparkles className="w-4 h-4 text-secondary" />
                <span>স্যাম্পল ডেমো পেজ</span>
              </button>
            </div>
          </div>
        </section>

        {/* Tier 1: Most Used Workflows (2-Column Studio Focus) */}
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-headline text-xl font-semibold text-on-surface">
              প্রধান ওয়ার্কফ্লো
            </h2>
            <span className="font-label text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
              MOST USED · 2 TOOLS
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 items-stretch gap-5">
            {featuredTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <article
                  key={tool.id}
                  onClick={() => onSelectTool(tool.id)}
                  className="group h-full bg-surface-container-lowest border border-outline-variant hover:border-primary rounded-2xl p-6 flex flex-col justify-between gap-4 cursor-pointer transition-all duration-150 hover:shadow-md"
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-12 h-12 rounded-xl bg-primary-tint text-on-primary-tint flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-label text-[11px] font-semibold px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant">
                        {tool.badge}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-[17px] font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {tool.title}
                      </h3>
                      <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-surface-container flex items-center justify-between">
                    <span className="font-body text-sm font-semibold text-primary">চালু করুন</span>
                    <ArrowRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform" />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Tier 2: Category Filter & Full Toolkit Directory (15 Tools -> 5x3) */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="font-headline text-xl font-semibold text-on-surface">
              সকল পিডিএফ টুল
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'সব টুল (১৭)' },
                { id: 'edit', label: 'এডিট, সাইন ও OCR' },
                { id: 'organize', label: 'পেজ সাজান ও মার্জ' },
                { id: 'optimize', label: 'কমপ্রেস' },
                { id: 'convert', label: 'কনভার্ট' },
                { id: 'security', label: 'সিকিউরিটি ও স্ট্যাম্প' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    filter === cat.id
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 items-stretch gap-4">
            {filteredTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <article
                  key={tool.id}
                  onClick={() => onSelectTool(tool.id)}
                  className="group h-full bg-surface-container-lowest border border-outline-variant hover:border-primary rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all duration-150 hover:shadow-md"
                >
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${tool.iconStyle}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className={`font-label text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          tool.isNew
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {tool.badge}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-[16px] font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {tool.title}
                      </h3>
                      <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-surface-container flex items-center justify-between">
                    <span className="font-body text-[13px] font-semibold text-primary">চালু করুন</span>
                    <ArrowRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform" />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Recent Files Section */}
        {recentFiles.length > 0 && (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-3.5">
            <div className="flex items-center gap-2 text-on-surface font-title font-semibold text-base">
              <Clock className="w-4 h-4 text-primary" />
              <span>সাম্প্রতিক ফাইলসমূহ (Recent Files)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recentFiles.map((rf, idx) => (
                <button
                  key={idx}
                  onClick={() => onOpenRecentFile && onOpenRecentFile(rf)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low hover:bg-primary-tint/50 border border-outline-variant/60 hover:border-primary text-left transition group"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary-tint text-on-primary-tint flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-on-surface group-hover:text-primary truncate">
                      {rf.fileName}
                    </div>
                    <div className="text-[10px] font-label text-on-surface-variant truncate">
                      {rf.filePath}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Privacy Footer */}
      <footer className="border-t border-outline-variant bg-surface-container-low mt-auto">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 py-4 flex items-center justify-center gap-2 text-center">
          <ShieldCheck className="w-4 h-4 text-primary flex-shrink-0" />
          <p className="font-body text-xs text-on-surface-variant">
            আপনার কোনো ফাইল ইন্টারনেটে আপলোড হয় না — সব প্রসেসিং আপনার পিসিতেই সম্পূর্ণ নিরাপদে সম্পন্ন হয়।
          </p>
        </div>
      </footer>
    </div>
  );
}
