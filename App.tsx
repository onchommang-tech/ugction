
import React, { useState } from 'react';
import { ContentType, StoryScene, AppMode, AnimationScene, CharacterReference, AnimationStyle, AnimationLanguage, AnimationAudience } from './types';
import FileUpload from './components/FileUpload';
import SceneCard from './components/SceneCard';
import AnimationCard from './components/AnimationCard';
import { 
  generateStoryBoard, 
  generateSceneImage, 
  generateSceneVideo, 
  generateAnimationStoryboard,
  extendAnimationStoryboard,
  generateSpeech
} from './services/geminiService';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.YUGISHI);

  // --- Yugishi State ---
  const [productName, setProductName] = useState('');
  const [targetAudience, setTargetAudience] = useState('Gen Z (18-24)');
  const [contentType, setContentType] = useState<ContentType>(ContentType.FASHION);
  const [bgDescription, setBgDescription] = useState('');
  const [yugishiAdditionalBrief, setYugishiAdditionalBrief] = useState(''); // New Brief
  const [yugishiIncludeVO, setYugishiIncludeVO] = useState(false); // New VO
  const [yugishiIncludeBGM, setYugishiIncludeBGM] = useState(false); // New BGM
  
  const [productImage, setProductImage] = useState<string | null>(null);
  const [modelImage, setModelImage] = useState<string | null>(null);
  const [selectedModelName, setSelectedModelName] = useState('');
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [scenes, setScenes] = useState<StoryScene[]>([]);

  // --- Animation State ---
  const [animationTitle, setAnimationTitle] = useState('');
  const [animationPlot, setAnimationPlot] = useState('');
  const [animationStyle, setAnimationStyle] = useState<AnimationStyle>(AnimationStyle.THREE_D);
  const [animationLanguage, setAnimationLanguage] = useState<AnimationLanguage>(AnimationLanguage.INDONESIA);
  const [animationAudience, setAnimationAudience] = useState<AnimationAudience>(AnimationAudience.KIDS);
  const [includeBGM, setIncludeBGM] = useState(true);
  const [includeVO, setIncludeVO] = useState(true);
  
  const [characters, setCharacters] = useState<CharacterReference[]>([
    { id: 'char1', type: 'image', image: '', description: '' }
  ]);
  const [animationScenes, setAnimationScenes] = useState<AnimationScene[]>([]);
  
  // Extension State
  const [isExtending, setIsExtending] = useState(false);
  const [extensionPlot, setExtensionPlot] = useState('');
  const [showExtendModal, setShowExtendModal] = useState(false);

  // --- Shared Status ---
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Yugishi Logic ---

  const handleGenerateYugishi = async () => {
    if (!productImage || !productName) {
      setError("Mohon lengkapi Nama Produk dan Foto Produk.");
      return;
    }
    if (!modelImage && !selectedModelName) {
      setError("Mohon upload foto model atau pilih referensi model dari daftar.");
      return;
    }

    setError(null);
    setIsGenerating(true);
    setScenes([]);

    try {
      const storyData = await generateStoryBoard(
        productName, 
        targetAudience, 
        contentType, 
        bgDescription,
        yugishiAdditionalBrief
      );
      
      const initialScenes: StoryScene[] = storyData.scenes.map((s, index) => ({
        id: index,
        ...s,
        isGeneratingImage: true,
        isGeneratingVideo: false,
        isGeneratingAudio: yugishiIncludeVO // Init as true if VO enabled
      }));

      setScenes(initialScenes);
      setIsGenerating(false);

      // Trigger Parallel Image Generation
      initialScenes.forEach(scene => {
        triggerYugishiImage(scene.id, scene.visualDescription);
        
        // Trigger Audio Generation if enabled
        if (yugishiIncludeVO) {
          triggerYugishiAudio(scene.id, scene.marketingCopy);
        }
      });

    } catch (e: any) {
      setError(e.message || "Gagal membuat konten.");
      setIsGenerating(false);
    }
  };

  const triggerYugishiImage = async (id: number, prompt: string, feedback?: string) => {
    try {
      const generatedImg = await generateSceneImage(
        prompt, 
        productImage!, 
        modelImage, 
        selectedModelName || null,
        bgImage || undefined,
        feedback,
        "9:16"
      );

      setScenes(prev => prev.map(s => 
        s.id === id 
          ? { ...s, generatedImageUrl: generatedImg, isGeneratingImage: false } 
          : s
      ));
    } catch (e) {
      console.error(`Failed scene ${id}`, e);
      setScenes(prev => prev.map(s => s.id === id ? { ...s, isGeneratingImage: false } : s));
    }
  };

  const triggerYugishiAudio = async (id: number, text: string) => {
    try {
      const audio = await generateSpeech(text);
      setScenes(prev => prev.map(s => 
        s.id === id 
          ? { ...s, audioData: audio, isGeneratingAudio: false } 
          : s
      ));
    } catch (e) {
      console.error(`Failed audio scene ${id}`, e);
      setScenes(prev => prev.map(s => s.id === id ? { ...s, isGeneratingAudio: false } : s));
    }
  };

  const handleRegenerateYugishi = (sceneId: number, feedback: string) => {
     setScenes(prev => prev.map(s => 
        s.id === sceneId 
          ? { ...s, isGeneratingImage: true, generatedImageUrl: undefined, generatedVideoUrl: undefined } 
          : s
      ));
     const scene = scenes.find(s => s.id === sceneId);
     if (scene) triggerYugishiImage(sceneId, scene.visualDescription, feedback);
  };

  const handleGenerateVideo = async (sceneId: number) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene || !scene.generatedImageUrl) return;
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isGeneratingVideo: true } : s));
    try {
      const videoUrl = await generateSceneVideo(scene.generatedImageUrl, scene.visualDescription, "9:16");
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, generatedVideoUrl: videoUrl, isGeneratingVideo: false } : s));
    } catch (e: any) {
      alert("Gagal membuat video: " + e.message);
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isGeneratingVideo: false } : s));
    }
  };

  // --- Animation Logic ---

  const handleCharacterChange = (index: number, field: keyof CharacterReference, value: any) => {
    const newChars = [...characters];
    (newChars[index] as any)[field] = value;
    setCharacters(newChars);
  };

  const addCharacterSlot = () => {
    if (characters.length < 3) {
      setCharacters([...characters, { id: `char${characters.length + 1}`, type: 'image', image: '', description: '' }]);
    }
  };

  const removeCharacterSlot = (index: number) => {
    if (characters.length > 1) {
      const newChars = characters.filter((_, i) => i !== index);
      setCharacters(newChars);
    }
  };

  const handleGenerateAnimation = async () => {
    // Validate
    // Filter characters that have either an image OR a description
    const validChars = characters.filter(c => (c.type === 'image' && c.image) || (c.type === 'text' && c.description));
    
    if (!animationTitle || !animationPlot) {
      setError("Mohon isi Judul dan Plot Cerita.");
      return;
    }
    if (validChars.length < 1) {
      setError("Minimal masukan 1 karakter (Foto atau Deskripsi).");
      return;
    }

    setError(null);
    setIsGenerating(true);
    setAnimationScenes([]);

    try {
      // 1. Generate Storyboard
      const storyData = await generateAnimationStoryboard(
        animationTitle, 
        animationPlot, 
        validChars.length,
        animationLanguage,
        animationAudience,
        includeBGM,
        includeVO
      );
      
      const initialScenes: AnimationScene[] = storyData.scenes.map((s, idx) => ({
        id: idx,
        sceneNumber: idx + 1,
        script: s.script,
        visualPrompt: s.visualPrompt,
        visualPromptID: s.visualPromptID,
        isGeneratingVisuals: true,
        isGeneratingAudio: includeVO, // Only generate audio if VO is enabled
        isGeneratingLandscapeVideo: false,
        isGeneratingPortraitVideo: false
      }));

      setAnimationScenes(initialScenes);
      setIsGenerating(false);

      // 2. Trigger Visuals (Landscape & Portrait) and Audio for each scene
      initialScenes.forEach((scene) => {
         triggerAnimationAssets(scene, validChars);
      });

    } catch (e: any) {
      setError(e.message || "Gagal membuat animasi.");
      setIsGenerating(false);
    }
  };

  const handleExtendAnimation = async () => {
    if (!extensionPlot) return;
    if (animationScenes.length >= 16) {
      alert("Maksimal 16 scene.");
      return;
    }
    
    setIsExtending(true);
    setShowExtendModal(false);

    try {
       // Get Context
       const lastScene = animationScenes[animationScenes.length - 1];
       const context = animationScenes.map(s => s.script).join(" ");
       const anchorImage = lastScene.landscapeImageUrl || lastScene.portraitImageUrl; 

       const newStoryData = await extendAnimationStoryboard(
          animationTitle,
          extensionPlot,
          context,
          animationLanguage,
          animationAudience,
          includeBGM,
          includeVO
       );

       const startId = animationScenes.length;
       const newScenes: AnimationScene[] = newStoryData.scenes.map((s, idx) => ({
         id: startId + idx,
         sceneNumber: startId + idx + 1,
         script: s.script,
         visualPrompt: s.visualPrompt,
         visualPromptID: s.visualPromptID,
         isGeneratingVisuals: true,
         isGeneratingAudio: includeVO,
         isGeneratingLandscapeVideo: false,
         isGeneratingPortraitVideo: false
       }));

       setAnimationScenes(prev => [...prev, ...newScenes]);
       
       const validChars = characters.filter(c => (c.type === 'image' && c.image) || (c.type === 'text' && c.description));
       
       newScenes.forEach(scene => {
          triggerAnimationAssets(scene, validChars, anchorImage);
       });

    } catch (e: any) {
       alert("Gagal menambah scene: " + e.message);
    } finally {
       setIsExtending(false);
       setExtensionPlot('');
    }
  };

  const triggerAnimationAssets = async (scene: AnimationScene, validChars: CharacterReference[], anchorImageB64?: string) => {
    // Generate Audio if enabled
    if (includeVO) {
        generateSpeech(scene.script).then(audio => {
          setAnimationScenes(prev => prev.map(s => s.id === scene.id ? { ...s, audioData: audio, isGeneratingAudio: false } : s));
        }).catch(e => {
          console.error("Audio gen failed", e);
          setAnimationScenes(prev => prev.map(s => s.id === scene.id ? { ...s, isGeneratingAudio: false } : s));
        });
    }

    // Generate Visuals (Pass raw validChars, geminiService handles text/image types)
    // Landscape (16:9)
    generateSceneImage(
      scene.visualPrompt, 
      null, 
      null, // No primary model var used here, logic handles validChars
      null, 
      undefined, 
      undefined, 
      "16:9", 
      validChars, 
      animationStyle,
      anchorImageB64
    )
      .then(img => {
        setAnimationScenes(prev => prev.map(s => s.id === scene.id ? { ...s, landscapeImageUrl: img } : s));
        checkVisualsDone(scene.id);
      })
      .catch(e => {
        console.error("Landscape failed", e);
        checkVisualsDone(scene.id);
      });

    // Portrait (9:16)
    generateSceneImage(
      scene.visualPrompt, 
      null, 
      null, 
      null, 
      undefined, 
      undefined, 
      "9:16", 
      validChars, 
      animationStyle,
      anchorImageB64
    )
      .then(img => {
        setAnimationScenes(prev => prev.map(s => s.id === scene.id ? { ...s, portraitImageUrl: img } : s));
        checkVisualsDone(scene.id);
      })
      .catch(e => {
        console.error("Portrait failed", e);
        checkVisualsDone(scene.id);
      });
  };

  const checkVisualsDone = (id: number) => {
    setAnimationScenes(prev => {
      const scene = prev.find(s => s.id === id);
      if (scene && (scene.landscapeImageUrl || scene.portraitImageUrl)) { 
         return prev.map(s => s.id === id ? { ...s, isGeneratingVisuals: false } : s);
      }
      return prev;
    });
  };

  const handleGenerateAnimationVideo = async (sceneId: number, ratio: '16:9' | '9:16') => {
    const scene = animationScenes.find(s => s.id === sceneId);
    if (!scene) return;

    setAnimationScenes(prev => prev.map(s => s.id === sceneId ? { 
      ...s, 
      isGeneratingLandscapeVideo: ratio === '16:9' ? true : s.isGeneratingLandscapeVideo,
      isGeneratingPortraitVideo: ratio === '9:16' ? true : s.isGeneratingPortraitVideo
    } : s));

    const sourceImage = ratio === '16:9' ? scene.landscapeImageUrl : scene.portraitImageUrl;
    if (!sourceImage) return;

    try {
      const videoUrl = await generateSceneVideo(sourceImage, `${animationStyle}, ${scene.visualPrompt}`, ratio);
      
      setAnimationScenes(prev => prev.map(s => s.id === sceneId ? { 
        ...s, 
        landscapeVideoUrl: ratio === '16:9' ? videoUrl : s.landscapeVideoUrl,
        portraitVideoUrl: ratio === '9:16' ? videoUrl : s.portraitVideoUrl,
        isGeneratingLandscapeVideo: ratio === '16:9' ? false : s.isGeneratingLandscapeVideo,
        isGeneratingPortraitVideo: ratio === '9:16' ? false : s.isGeneratingPortraitVideo
      } : s));

    } catch (e: any) {
      alert("Gagal membuat video animasi: " + e.message);
      setAnimationScenes(prev => prev.map(s => s.id === sceneId ? { 
        ...s, 
        isGeneratingLandscapeVideo: ratio === '16:9' ? false : s.isGeneratingLandscapeVideo,
        isGeneratingPortraitVideo: ratio === '9:16' ? false : s.isGeneratingPortraitVideo
      } : s));
    }
  };

  // --- Render ---

  return (
    <div className="min-h-screen pb-20 bg-gradient-to-br from-yellow-200 to-yellow-50">
      {/* Header & Nav */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-black rounded-md flex items-center justify-center text-green-400 font-black text-sm" style={{ fontFamily: "'Outfit', sans-serif" }}>UG</div>
             <h1 className="text-2xl font-black tracking-tight hidden sm:block" style={{ fontFamily: "'Outfit', sans-serif" }}>
               <span className="text-black">UGC</span><span className="text-green-600">TION</span>
             </h1>
          </div>
          
          <nav className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setMode(AppMode.YUGISHI)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                mode === AppMode.YUGISHI 
                  ? 'bg-white text-green-700 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Yugishi
            </button>
            <button
              onClick={() => setMode(AppMode.ANIMATION)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                mode === AppMode.ANIMATION 
                  ? 'bg-white text-green-700 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Animation
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-start gap-2">
            <span className="font-bold">Error:</span> {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* --- LEFT COLUMN (CONTROLS) --- */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              
              {/* YUGISHI FORM */}
              {mode === AppMode.YUGISHI && (
                <>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 text-green-700">Konfigurasi Yugishi</h2>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Nama Produk <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        className="w-full rounded-lg border-gray-300 shadow-sm focus:border-black focus:ring focus:ring-green-200 p-2 border text-sm"
                        placeholder="Nama produk..."
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Tipe Konten</label>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.values(ContentType).map((type) => (
                          <button
                            key={type}
                            onClick={() => setContentType(type)}
                            className={`text-[10px] py-2 px-1 rounded border ${contentType === type ? 'bg-black text-white border-black' : 'bg-white text-gray-600 border-gray-200'}`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Target Audiens</label>
                      <select value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className="w-full rounded-lg border-gray-300 p-2 border text-sm">
                        <option>Gen Z (18-24)</option>
                        <option>Milenial (25-40)</option>
                        <option>Gen X (41-56)</option>
                      </select>
                    </div>

                    <div className="border-t pt-4 space-y-4">
                      <FileUpload label="Ref. Produk" image={productImage} onImageChange={setProductImage} required />
                      
                      <div className="space-y-2">
                        <FileUpload label="Ref. Model" image={modelImage} onImageChange={(v) => { setModelImage(v); if(v) setSelectedModelName(''); }} />
                        {!modelImage && (
                          <select value={selectedModelName} onChange={(e) => setSelectedModelName(e.target.value)} className="w-full text-sm border p-2 rounded">
                             <option value="">-- Atau Pilih Model --</option>
                             <option value="Dian Sastro">Dian Sastro</option>
                             <option value="Nicholas Saputra">Nicholas Saputra</option>
                             <option value="Manekin">Manekin</option>
                          </select>
                        )}
                      </div>

                      <FileUpload label="Background (Opsional)" image={bgImage} onImageChange={setBgImage} />
                    </div>

                    {/* NEW: Additional Brief & Audio Toggles */}
                    <div className="border-t pt-4 space-y-3">
                       <label className="block text-xs font-bold text-gray-700">Pengaturan Audio</label>
                       <div className="flex gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={yugishiIncludeVO}
                              onChange={(e) => setYugishiIncludeVO(e.target.checked)}
                              className="rounded text-black focus:ring-black"
                            />
                            <span className="text-xs font-semibold text-gray-700">Voice Over</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={yugishiIncludeBGM}
                              onChange={(e) => setYugishiIncludeBGM(e.target.checked)}
                              className="rounded text-black focus:ring-black"
                            />
                            <span className="text-xs font-semibold text-gray-700">Background Music</span>
                          </label>
                       </div>
                    </div>

                    <div>
                       <label className="block text-xs font-bold text-gray-700 mb-1">Additional Brief / Skenario Tambahan</label>
                       <textarea 
                          value={yugishiAdditionalBrief}
                          onChange={(e) => setYugishiAdditionalBrief(e.target.value)}
                          className="w-full h-24 p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-black"
                          placeholder="Tambahkan detail spesifik atau skenario yang diinginkan (Opsional)..."
                       />
                    </div>

                    <button
                      onClick={handleGenerateYugishi}
                      disabled={isGenerating}
                      className={`w-full py-3 rounded-xl text-white font-bold shadow ${isGenerating ? 'bg-gray-400' : 'bg-black hover:bg-gray-800'}`}
                    >
                      {isGenerating ? "Sedang Membuat..." : "Buat Kampanye"}
                    </button>
                  </div>
                </>
              )}

              {/* ANIMATION FORM */}
              {mode === AppMode.ANIMATION && (
                <>
                  <h2 className="text-lg font-bold text-gray-900 mb-4 text-green-700">Konfigurasi Animation</h2>
                  <div className="space-y-4">
                    <div>
                       <label className="block text-xs font-bold text-gray-700 mb-1">Judul Animasi <span className="text-red-500">*</span></label>
                       <input 
                          type="text" 
                          value={animationTitle}
                          onChange={(e) => setAnimationTitle(e.target.value)}
                          className="w-full rounded-lg border-gray-300 p-2 border text-sm"
                          placeholder="Petualangan di..."
                       />
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Bahasa (Script & VO)</label>
                        <select 
                          value={animationLanguage}
                          onChange={(e) => setAnimationLanguage(e.target.value as AnimationLanguage)}
                          className="w-full rounded-lg border-gray-300 p-2 border text-sm"
                        >
                          {Object.values(AnimationLanguage).map((lang) => (
                            <option key={lang} value={lang}>{lang}</option>
                          ))}
                        </select>
                      </div>
                      
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Target Audiens</label>
                        <select 
                          value={animationAudience}
                          onChange={(e) => setAnimationAudience(e.target.value as AnimationAudience)}
                          className="w-full rounded-lg border-gray-300 p-2 border text-sm"
                        >
                          {Object.values(AnimationAudience).map((aud) => (
                            <option key={aud} value={aud}>{aud}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                         <label className="block text-xs font-bold text-gray-700 mb-1">Gaya Animasi</label>
                         <select 
                          value={animationStyle}
                          onChange={(e) => setAnimationStyle(e.target.value as AnimationStyle)}
                          className="w-full rounded-lg border-gray-300 p-2 border text-sm"
                         >
                           {Object.values(AnimationStyle).map((style) => (
                             <option key={style} value={style}>{style}</option>
                           ))}
                         </select>
                      </div>
                    </div>

                    {/* Parameter Toggles */}
                    <div className="flex gap-4 border-t border-b py-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={includeVO}
                          onChange={(e) => setIncludeVO(e.target.checked)}
                          className="rounded text-black focus:ring-black"
                        />
                        <span className="text-xs font-semibold text-gray-700">Voice Over</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={includeBGM}
                          onChange={(e) => setIncludeBGM(e.target.checked)}
                          className="rounded text-black focus:ring-black"
                        />
                        <span className="text-xs font-semibold text-gray-700">Background Music (SFX)</span>
                      </label>
                    </div>

                    <div>
                       <label className="block text-xs font-bold text-gray-700 mb-1">Plot Cerita (Awal) <span className="text-red-500">*</span></label>
                       <textarea 
                          value={animationPlot}
                          onChange={(e) => setAnimationPlot(e.target.value)}
                          className="w-full rounded-lg border-gray-300 p-2 border text-sm h-24"
                          placeholder="Ceritakan alur singkat..."
                       />
                    </div>

                    <div className="border-t pt-2">
                      <div className="flex justify-between items-center mb-2">
                         <label className="text-xs font-bold text-gray-700">Karakter (1-3)</label>
                         <div className="space-x-2">
                            {characters.length < 3 && <button onClick={addCharacterSlot} className="text-xs text-green-700 underline">+ Tambah</button>}
                         </div>
                      </div>
                      
                      <div className="space-y-4">
                        {characters.map((char, idx) => (
                           <div key={char.id} className="relative p-3 border rounded-lg bg-gray-50">
                              <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-bold text-gray-600">Karakter {idx + 1}</span>
                                <div className="flex gap-2 text-[10px]">
                                   <button 
                                      onClick={() => handleCharacterChange(idx, 'type', 'image')}
                                      className={`px-2 py-1 rounded ${char.type === 'image' ? 'bg-black text-white' : 'bg-gray-200'}`}
                                   >
                                     Foto
                                   </button>
                                   <button 
                                      onClick={() => handleCharacterChange(idx, 'type', 'text')}
                                      className={`px-2 py-1 rounded ${char.type === 'text' ? 'bg-black text-white' : 'bg-gray-200'}`}
                                   >
                                     Teks
                                   </button>
                                </div>
                              </div>

                              {char.type === 'image' ? (
                                <FileUpload 
                                  label="" 
                                  image={char.image} 
                                  onImageChange={(val) => handleCharacterChange(idx, 'image', val)}
                                />
                              ) : (
                                <textarea
                                  value={char.description}
                                  onChange={(e) => handleCharacterChange(idx, 'description', e.target.value)}
                                  placeholder="Deskripsikan karakter (Contoh: Robot biru kecil yang ramah...)"
                                  className="w-full p-2 text-sm border rounded"
                                  rows={3}
                                />
                              )}

                              {characters.length > 1 && (
                                <button 
                                  onClick={() => removeCharacterSlot(idx)}
                                  className="absolute -top-2 -right-2 text-red-500 bg-white p-1 shadow-sm rounded-full border border-gray-200"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                  </svg>
                                </button>
                              )}
                           </div>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleGenerateAnimation}
                      disabled={isGenerating}
                      className={`w-full py-3 rounded-xl text-white font-bold shadow ${isGenerating ? 'bg-gray-400' : 'bg-black hover:bg-gray-800'}`}
                    >
                      {isGenerating ? "Sedang Render..." : "Generate Animation (4 Scene)"}
                    </button>
                  </div>
                </>
              )}

            </div>
          </div>

          {/* --- RIGHT COLUMN (RESULTS) --- */}
          <div className="lg:col-span-8">
             
             {/* YUGISHI RESULTS */}
             {mode === AppMode.YUGISHI && (
               scenes.length > 0 ? (
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                   {scenes.map((scene) => (
                     <SceneCard 
                      key={scene.id} 
                      scene={scene} 
                      onGenerateVideo={handleGenerateVideo}
                      onRegenerate={handleRegenerateYugishi}
                     />
                   ))}
                 </div>
               ) : (
                 <EmptyState text="Buat cerita visual produk Anda dengan Yugishi." />
               )
             )}

             {/* ANIMATION RESULTS */}
             {mode === AppMode.ANIMATION && (
               animationScenes.length > 0 ? (
                  <div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                      {animationScenes.map((scene) => (
                        <AnimationCard 
                          key={scene.id} 
                          scene={scene} 
                          onGenerateVideo={handleGenerateAnimationVideo}
                        />
                      ))}
                    </div>

                    {/* EXTEND STORY BUTTON */}
                    {animationScenes.length < 16 && (
                       <div className="flex justify-center pb-8">
                         <button
                           onClick={() => setShowExtendModal(true)}
                           className="bg-white border-2 border-dashed border-gray-300 text-gray-600 px-6 py-3 rounded-xl font-bold hover:bg-gray-50 hover:border-black hover:text-black transition-all flex items-center gap-2"
                         >
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                           </svg>
                           Tambah Scene Berikutnya
                         </button>
                       </div>
                    )}
                  </div>
               ) : (
                  <EmptyState text="Buat storyboard animasi dengan karakter pilihan Anda." />
               )
             )}

          </div>
        </div>

        {/* EXTEND MODAL */}
        {showExtendModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowExtendModal(false)}>
            <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl p-6" onClick={e => e.stopPropagation()}>
               <h3 className="text-lg font-bold text-gray-900 mb-2">Lanjutkan Cerita</h3>
               <p className="text-sm text-gray-500 mb-4">
                 Scene baru akan dibuat melanjutkan cerita terakhir. Gambar terakhir akan digunakan sebagai referensi visual.
               </p>
               
               <label className="block text-xs font-bold text-gray-700 mb-1">Plot Selanjutnya</label>
               <textarea 
                  value={extensionPlot}
                  onChange={(e) => setExtensionPlot(e.target.value)}
                  className="w-full h-32 p-3 border border-gray-300 rounded-lg text-sm mb-4 focus:ring-2 focus:ring-black focus:border-black"
                  placeholder="Apa yang terjadi selanjutnya?..."
               />
               
               <div className="flex justify-end gap-3">
                 <button 
                   onClick={() => setShowExtendModal(false)}
                   className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-lg"
                 >
                   Batal
                 </button>
                 <button 
                   onClick={handleExtendAnimation}
                   disabled={isExtending || !extensionPlot}
                   className="px-4 py-2 bg-black text-white font-bold rounded-lg hover:bg-gray-800 disabled:bg-gray-400"
                 >
                   {isExtending ? "Memproses..." : "Buat 4 Scene Baru"}
                 </button>
               </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center">
    <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-green-700 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
    <h3 className="text-xl font-medium text-gray-900">Mulai Berkreasi</h3>
    <p className="text-gray-500 max-w-sm mt-2">{text}</p>
  </div>
);

export default App;
