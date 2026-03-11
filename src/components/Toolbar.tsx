import React from 'react';
import { 
  Upload, 
  Plus, 
  Trash2, 
  Copy, 
  ArrowUp, 
  ArrowDown, 
  Wand2, 
  Volume2, 
  Download,
  Type,
  MousePointer2,
  Palette,
  Gauge,
  Camera
} from 'lucide-react';
import { Layer, Asset } from '../types';

interface Props {
  selectedLayerIds: string[];
  layers: Layer[];
  setLayers: React.Dispatch<React.SetStateAction<Layer[]>>;
  onAddText: () => void;
  onImport: () => void;
  onExport: () => void;
  onSnapshot: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onTranscribe: () => void;
  onAnalyzeSounds: () => void;
  isTranscribing: boolean;
  isAnalyzing: boolean;
  isExporting: boolean;
}

export default function Toolbar({
  selectedLayerIds,
  layers,
  setLayers,
  onAddText,
  onImport,
  onExport,
  onSnapshot,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onTranscribe,
  onAnalyzeSounds,
  isTranscribing,
  isAnalyzing,
  isExporting
}: Props) {
  const selectedLayer = layers.find(l => selectedLayerIds.includes(l.id));
  const isMediaLayer = selectedLayer && (selectedLayer.type === 'video' || selectedLayer.type === 'audio');

  return (
    <div className="bg-neutral-900 border-b border-neutral-800 px-3 py-1 flex items-center gap-4 shrink-0 overflow-x-auto no-scrollbar">
      {/* Media Group */}
      <div className="flex items-center gap-1 pr-4 border-r border-neutral-800">
        <button
          onClick={onImport}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all group"
          title="استيراد وسائط"
        >
          <Upload size={16} className="group-hover:scale-110 transition-transform" />
          <span className="text-[9px] font-medium uppercase tracking-tighter">استيراد</span>
        </button>
        <button
          onClick={onAddText}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all group"
          title="إضافة نص"
        >
          <Type size={16} className="group-hover:scale-110 transition-transform" />
          <span className="text-[9px] font-medium uppercase tracking-tighter">نص</span>
        </button>
      </div>

      {/* Edit Group */}
      <div className="flex items-center gap-1 pr-4 border-r border-neutral-800">
        <button
          onClick={onDelete}
          disabled={selectedLayerIds.length === 0}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-md hover:bg-red-500/10 text-neutral-400 hover:text-red-400 transition-all disabled:opacity-30 disabled:cursor-not-allowed group"
          title="حذف الطبقة"
        >
          <Trash2 size={16} className="group-hover:scale-110 transition-transform" />
          <span className="text-[9px] font-medium uppercase tracking-tighter">حذف</span>
        </button>
        <button
          onClick={onDuplicate}
          disabled={selectedLayerIds.length === 0}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed group"
          title="تكرار الطبقة"
        >
          <Copy size={16} className="group-hover:scale-110 transition-transform" />
          <span className="text-[9px] font-medium uppercase tracking-tighter">تكرار</span>
        </button>
        <div className="flex flex-col gap-1 ml-2">
          <button
            onClick={onMoveUp}
            disabled={selectedLayerIds.length === 0}
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all disabled:opacity-30"
            title="تحريك للأعلى"
          >
            <ArrowUp size={14} />
          </button>
          <button
            onClick={onMoveDown}
            disabled={selectedLayerIds.length === 0}
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all disabled:opacity-30"
            title="تحريك للأسفل"
          >
            <ArrowDown size={14} />
          </button>
        </div>
      </div>

      {/* Visual Effects Group */}
      <div className="flex items-center gap-1 pr-4 border-r border-neutral-800">
        <div className={`flex flex-col items-center gap-0.5 p-1.5 rounded-md text-neutral-400 group relative ${(!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'image')) ? 'opacity-30' : 'hover:bg-neutral-800 hover:text-white'}`}>
          <Palette size={16} className="group-hover:scale-110 transition-transform" />
          <select 
            className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
            value={selectedLayer?.filterPreset || 'none'}
            onChange={(e) => {
              const preset = e.target.value as any;
              setLayers(prev => prev.map(l => selectedLayerIds.includes(l.id) ? { ...l, filterPreset: preset } : l));
            }}
            disabled={!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'image')}
          >
            <option value="none">بدون فلتر</option>
            <option value="cinematic">سينمائي</option>
            <option value="bw">أبيض وأسود</option>
            <option value="sepia">سيبيا</option>
            <option value="vintage">عتيق</option>
            <option value="warm">دافئ</option>
            <option value="cool">بارد</option>
          </select>
          <span className="text-[9px] font-medium uppercase tracking-tighter">الفلاتر</span>
        </div>

        <div className={`flex flex-col items-center gap-0.5 p-1.5 rounded-md text-neutral-400 group relative ${(!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'audio')) ? 'opacity-30' : 'hover:bg-neutral-800 hover:text-white'}`}>
          <Gauge size={16} className="group-hover:scale-110 transition-transform" />
          <select 
            className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
            value={selectedLayer?.playbackRate || 1}
            onChange={(e) => {
              const rate = Number(e.target.value);
              setLayers(prev => prev.map(l => selectedLayerIds.includes(l.id) ? { ...l, playbackRate: rate } : l));
            }}
            disabled={!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'audio')}
          >
            <option value="0.5">0.5x (بطيء)</option>
            <option value="1">1.0x (عادي)</option>
            <option value="1.5">1.5x</option>
            <option value="2">2.0x (سريع)</option>
            <option value="4">4.0x (فائق)</option>
          </select>
          <span className="text-[9px] font-medium uppercase tracking-tighter">السرعة</span>
        </div>
      </div>

      {/* AI Group */}
      <div className="flex items-center gap-1 pr-4 border-r border-neutral-800">
        <button
          onClick={onTranscribe}
          disabled={!isMediaLayer || isTranscribing}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-md transition-all disabled:opacity-30 disabled:cursor-not-allowed group ${isTranscribing ? 'bg-emerald-500/20 text-emerald-400' : 'hover:bg-neutral-800 text-neutral-400 hover:text-white'}`}
          title="تفريغ نصي تلقائي (AI)"
        >
          <Wand2 size={16} className={isTranscribing ? 'animate-pulse' : 'group-hover:scale-110 transition-transform'} />
          <span className="text-[9px] font-medium uppercase tracking-tighter">تفريغ نصي</span>
        </button>
        <button
          onClick={onAnalyzeSounds}
          disabled={!isMediaLayer || isAnalyzing}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-md transition-all disabled:opacity-30 disabled:cursor-not-allowed group ${isAnalyzing ? 'bg-blue-500/20 text-blue-400' : 'hover:bg-neutral-800 text-neutral-400 hover:text-white'}`}
          title="تحليل الأصوات (AI)"
        >
          <Volume2 size={16} className={isAnalyzing ? 'animate-pulse' : 'group-hover:scale-110 transition-transform'} />
          <span className="text-[9px] font-medium uppercase tracking-tighter">تحليل الأصوات</span>
        </button>
      </div>

      {/* Project Group */}
      <div className="flex items-center gap-1">
        <button
          onClick={onSnapshot}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all group"
          title="أخذ لقطة"
        >
          <Camera size={16} className="group-hover:scale-110 transition-transform" />
          <span className="text-[9px] font-medium uppercase tracking-tighter">لقطة</span>
        </button>
        <button
          onClick={onExport}
          disabled={isExporting || layers.length === 0}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-md transition-all disabled:opacity-30 disabled:cursor-not-allowed group ${isExporting ? 'bg-emerald-600 text-white' : 'bg-emerald-600/10 text-emerald-500 hover:bg-emerald-600 hover:text-white'}`}
          title="تصدير الفيديو"
        >
          <Download size={16} className={isExporting ? 'animate-bounce' : 'group-hover:scale-110 transition-transform'} />
          <span className="text-[9px] font-medium uppercase tracking-tighter">تصدير</span>
        </button>
      </div>

      {/* Selection Status */}
      <div className="ml-auto flex items-center gap-3 text-neutral-500">
        <div className="flex items-center gap-2 px-3 py-1 bg-neutral-950 rounded-full border border-neutral-800">
          <MousePointer2 size={12} />
          <span className="text-[10px] font-medium truncate max-w-[120px]">
            {selectedLayer ? selectedLayer.name : 'لا يوجد تحديد'}
          </span>
        </div>
      </div>
    </div>
  );
}
