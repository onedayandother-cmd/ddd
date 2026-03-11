import React, { useRef, useState } from 'react';
import { Asset, Layer } from '../types';
import { Upload, Plus, Film, Image as ImageIcon, Music, Type, Search, Library, Sparkles, Loader2 } from 'lucide-react';
import { desktopAPI, isDesktopApp } from '../services/desktop';
import { generateAIImage, generateAIVideo } from '../services/gemini';

interface Props {
  assets: Asset[];
  setAssets: React.Dispatch<React.SetStateAction<Asset[]>>;
  setLayers: React.Dispatch<React.SetStateAction<Layer[]>>;
  onImport: () => void;
  onAddText: () => void;
}

const STOCK_AUDIO = [
  { id: 'stock-1', name: 'مطر غزير', category: 'طبيعة', mood: 'هادئ', url: 'https://actions.google.com/sounds/v1/weather/rain_heavy_loud.ogg' },
  { id: 'stock-2', name: 'أمواج المحيط', category: 'طبيعة', mood: 'مريح', url: 'https://actions.google.com/sounds/v1/water/waves_crashing_on_rock_beach.ogg' },
  { id: 'stock-3', name: 'خرخرة قطة', category: 'حيوانات', mood: 'لطيف', url: 'https://actions.google.com/sounds/v1/animals/cat_purr_close.ogg' },
  { id: 'stock-4', name: 'خطوات على الحصى', category: 'فولي', mood: 'محايد', url: 'https://actions.google.com/sounds/v1/foley/footsteps_on_gravel.ogg' },
  { id: 'stock-5', name: 'نفس فضائي', category: 'خيال علمي', mood: 'مخيف', url: 'https://actions.google.com/sounds/v1/science_fiction/alien_breath.ogg' },
  { id: 'stock-6', name: 'منبه', category: 'تأثيرات', mood: 'عاجل', url: 'https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg' },
  { id: 'stock-7', name: 'كتابة على لوحة المفاتيح', category: 'فولي', mood: 'محايد', url: 'https://actions.google.com/sounds/v1/office/keyboard_typing_fast.ogg' },
  { id: 'stock-8', name: 'هتاف الجمهور', category: 'تأثيرات', mood: 'سعيد', url: 'https://actions.google.com/sounds/v1/crowds/crowd_cheer_med.ogg' },
];

export default function MediaLibrary({ assets, setAssets, setLayers, onImport, onAddText }: Props) {
  const [activeTab, setActiveTab] = useState<'local' | 'stock' | 'ai'>('local');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiType, setAiType] = useState<'image' | 'video'>('image');

  const categories = ['الكل', ...Array.from(new Set(STOCK_AUDIO.map(s => s.category)))];

  const filteredStock = STOCK_AUDIO.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.mood.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'الكل' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const addAssetToTimeline = (asset: Asset) => {
    const newLayer: Layer = {
      id: Math.random().toString(36).substring(7),
      assetId: asset.id,
      type: asset.type,
      name: asset.name,
      startTime: 0,
      duration: asset.duration || 5,
      offset: 0,
      x: asset.type === 'text' ? 1920 / 2 : 0,
      y: asset.type === 'text' ? 1080 / 2 : 0,
      width: asset.type === 'audio' ? 0 : (asset.element as any)?.videoWidth || (asset.element as any)?.width || 1920,
      height: asset.type === 'audio' ? 0 : (asset.element as any)?.videoHeight || (asset.element as any)?.height || 1080,
      opacity: 1,
      text: asset.type === 'text' ? 'انقر مرتين للتعديل' : undefined,
      fontSize: asset.type === 'text' ? 120 : undefined,
      fontFamily: asset.type === 'text' ? 'Inter' : undefined,
      color: asset.type === 'text' ? '#ffffff' : undefined,
      textAlign: asset.type === 'text' ? 'center' : undefined,
      chromaKeyEnabled: false,
      chromaColor: '#00ff00',
      chromaSimilarity: 0.4,
      chromaSmoothness: 0.1,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      blur: 0,
      vignette: 0,
      volume: 1,
      pan: 0,
      muted: false,
      noiseReduction: 0,
      autoDucking: false,
      vocalIsolation: false,
      transitionIn: { type: 'none', duration: 1, easing: 'ease-in-out' },
      transitionOut: { type: 'none', duration: 1, easing: 'ease-in-out' },
      playbackRate: 1,
      filterPreset: 'none',
    };
    setLayers((prev) => [...prev, newLayer]);
  };

  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    try {
      let url = '';
      let type: 'image' | 'video' = aiType;
      let name = `AI ${aiType}: ${aiPrompt.substring(0, 15)}...`;
      
      if (aiType === 'image') {
        url = await generateAIImage(aiPrompt);
      } else {
        url = await generateAIVideo(aiPrompt);
      }

      const id = Math.random().toString(36).substring(7);
      let element: HTMLVideoElement | HTMLImageElement;

      if (aiType === 'video') {
        element = document.createElement('video');
        element.src = url;
        element.onloadedmetadata = () => {
          const videoElement = element as HTMLVideoElement;
          const newAsset: Asset = { id, type: 'video', url, element: videoElement, duration: videoElement.duration, name };
          setAssets(prev => [...prev, newAsset]);
          addAssetToTimeline(newAsset);
        };
      } else {
        element = new Image();
        element.src = url;
        element.onload = () => {
          const newAsset: Asset = { id, type: 'image', url, element, duration: 5, name };
          setAssets(prev => [...prev, newAsset]);
          addAssetToTimeline(newAsset);
        };
      }
      setAiPrompt('');
      setActiveTab('local');
    } catch (error) {
      console.error("AI Generation failed:", error);
      alert("فشل توليد الوسائط بالذكاء الاصطناعي.");
    } finally {
      setIsGenerating(false);
    }
  };

  const addStockAudio = (item: typeof STOCK_AUDIO[0]) => {
    const existingAsset = assets.find(a => a.url === item.url);
    if (existingAsset) {
      addAssetToTimeline(existingAsset);
      return;
    }

    const element = new Audio(item.url);
    element.crossOrigin = 'anonymous';
    element.onloadedmetadata = () => {
      const newAsset: Asset = {
        id: Math.random().toString(36).substring(7),
        type: 'audio',
        url: item.url,
        element,
        duration: element.duration,
        name: item.name
      };
      setAssets((prev) => [...prev, newAsset]);
      addAssetToTimeline(newAsset);
    };
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-neutral-800">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">الوسائط</h2>
          <div className="flex gap-1">
            <button 
              onClick={onAddText}
              className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-md transition-colors"
              title="إضافة نص"
            >
              <Type size={16} className="text-neutral-300" />
            </button>
            <button 
              onClick={onImport}
              className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-md transition-colors"
              title="رفع وسائط"
            >
              <Upload size={16} className="text-neutral-300" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('local')}
              className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-colors ${activeTab === 'local' ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
            >
              وسائطي
            </button>
            <button
              onClick={() => setActiveTab('stock')}
              className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-colors flex items-center justify-center gap-1 ${activeTab === 'stock' ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
            >
              <Library size={10} />
              مكتبة الصوت
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-colors flex items-center justify-center gap-1 ${activeTab === 'ai' ? 'bg-purple-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
            >
              <Sparkles size={10} />
              ذكاء اصطناعي
            </button>
          </div>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {activeTab === 'local' ? (
          assets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-neutral-500 p-4 text-center">
              <Upload size={32} className="mb-2 opacity-50" />
              <p className="text-xs">قم برفع الفيديوهات أو الصور أو الصوت للبدء</p>
            </div>
          ) : (
            assets.map((asset) => (
              <div key={asset.id} className="group relative bg-neutral-800 rounded-md overflow-hidden flex items-center p-2 gap-3 hover:bg-neutral-700 transition-colors">
                <div className="w-12 h-12 bg-neutral-900 rounded flex items-center justify-center shrink-0 overflow-hidden">
                  {asset.type === 'video' && <Film size={20} className="text-blue-400" />}
                  {asset.type === 'image' && asset.url && (
                    <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                  )}
                  {asset.type === 'audio' && <Music size={20} className="text-emerald-400" />}
                  {asset.type === 'text' && <Type size={20} className="text-purple-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-neutral-200 truncate">{asset.name}</p>
                  <p className="text-[10px] text-neutral-500">{asset.type === 'video' ? 'فيديو' : asset.type === 'image' ? 'صورة' : asset.type === 'audio' ? 'صوت' : 'نص'} • {asset.duration.toFixed(1)}ث</p>
                </div>
                <button 
                  onClick={() => addAssetToTimeline(asset)}
                  className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity"
                  title="إضافة للتايم لاين"
                >
                  <Plus size={16} />
                </button>
              </div>
            ))
          )
        ) : activeTab === 'stock' ? (
          <div className="space-y-3">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                placeholder="ابحث عن صوت أو حالة..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2 py-1 rounded-full text-[10px] font-medium transition-colors ${selectedCategory === cat ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="space-y-2 pt-2 border-t border-neutral-800">
              {filteredStock.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-4">لم يتم العثور على نتائج.</p>
              ) : (
                filteredStock.map(item => (
                  <div key={item.id} className="group relative bg-neutral-800 rounded-md overflow-hidden flex items-center p-2 gap-3 hover:bg-neutral-700 transition-colors">
                    <div className="w-10 h-10 bg-neutral-900 rounded flex items-center justify-center shrink-0 overflow-hidden">
                      <Music size={16} className="text-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-neutral-200 truncate">{item.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-neutral-500 bg-neutral-900 px-1.5 py-0.5 rounded">{item.category}</span>
                        <span className="text-[10px] text-neutral-500 bg-neutral-900 px-1.5 py-0.5 rounded">{item.mood}</span>
                      </div>
                    </div>
                    <button 
                      onClick={() => addStockAudio(item)}
                      className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity"
                      title="إضافة للتايم لاين"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-neutral-950/50 p-3 rounded-lg border border-neutral-800/50 space-y-3">
              <div className="flex gap-2">
                <button 
                  onClick={() => setAiType('image')}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-colors ${aiType === 'image' ? 'bg-purple-600 text-white' : 'bg-neutral-800 text-neutral-400'}`}
                >
                  توليد صورة
                </button>
                <button 
                  onClick={() => setAiType('video')}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-colors ${aiType === 'video' ? 'bg-purple-600 text-white' : 'bg-neutral-800 text-neutral-400'}`}
                >
                  توليد فيديو
                </button>
              </div>
              <textarea
                placeholder={aiType === 'image' ? "صف الصورة التي تريد توليدها..." : "صف مشهد الفيديو الذي تريد توليده..."}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md p-2 text-xs text-neutral-200 focus:border-purple-500 outline-none min-h-[80px] resize-none"
              />
              <button
                onClick={handleAIGenerate}
                disabled={isGenerating || !aiPrompt.trim()}
                className="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-md text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    جاري التوليد...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    توليد الآن
                  </>
                )}
              </button>
              <p className="text-[9px] text-neutral-500 text-center">
                {aiType === 'video' ? 'توليد الفيديو قد يستغرق بضع دقائق.' : 'توليد الصور يتم خلال ثوانٍ.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
