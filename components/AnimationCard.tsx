
import React, { useState, useEffect, useRef } from 'react';
import { AnimationScene } from '../types';

interface AnimationCardProps {
  scene: AnimationScene;
  onGenerateVideo: (sceneId: number, ratio: '16:9' | '9:16') => void;
}

const AnimationCard: React.FC<AnimationCardProps> = ({ scene, onGenerateVideo }) => {
  const [activeTab, setActiveTab] = useState<'landscape' | 'portrait'>('landscape');
  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup audio on unmount
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const playAudio = async () => {
    if (!scene.audioData) return;
    
    // Stop if currently playing
    if (isPlaying) {
       if (sourceNodeRef.current) {
         sourceNodeRef.current.stop();
         sourceNodeRef.current = null;
       }
       setIsPlaying(false);
       return;
    }

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      // Base64 decoding
      const binaryString = atob(scene.audioData);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Decode audio data
      const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer.slice(0));
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => setIsPlaying(false);
      
      source.start();
      sourceNodeRef.current = source;
      setIsPlaying(true);

    } catch (e) {
      console.error("Error playing audio", e);
      alert("Gagal memutar audio");
      setIsPlaying(false);
    }
  };

  const getActiveImage = () => {
    return activeTab === 'landscape' ? scene.landscapeImageUrl : scene.portraitImageUrl;
  };

  const getActiveVideo = () => {
    return activeTab === 'landscape' ? scene.landscapeVideoUrl : scene.portraitVideoUrl;
  };

  const isGeneratingActiveVideo = () => {
    return activeTab === 'landscape' ? scene.isGeneratingLandscapeVideo : scene.isGeneratingPortraitVideo;
  };

  const getVideoJsonPrompt = () => {
     const jsonStructure = {
      prompt: `Cinematic movement, ${scene.visualPrompt}`,
      aspect_ratio: activeTab === 'landscape' ? '16:9' : '9:16',
      resolution: "720p",
      model: "veo-3.1-fast-generate-preview"
    };
    return JSON.stringify(jsonStructure, null, 2);
  };

  const handleCopyVideoJson = () => {
    navigator.clipboard.writeText(getVideoJsonPrompt());
    alert("JSON Video Prompt berhasil disalin!");
  };

  const handleCopyIndonesianPrompt = () => {
    navigator.clipboard.writeText(scene.visualPromptID || "Deskripsi tidak tersedia");
    alert("Prompt Bahasa Indonesia berhasil disalin!");
  };

  const handleDownloadImage = () => {
    const imgUrl = getActiveImage();
    if (imgUrl) {
        const link = document.createElement('a');
        link.href = imgUrl;
        link.download = `animation-scene-${scene.sceneNumber}-${activeTab}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-100 flex flex-col relative">
      {/* Header / Tabs */}
      <div className="flex border-b border-gray-100">
        <button
          onClick={() => setActiveTab('landscape')}
          className={`flex-1 py-2 text-xs font-medium text-center transition-colors ${activeTab === 'landscape' ? 'bg-gray-100 text-green-700' : 'text-gray-500 hover:bg-gray-50'}`}
        >
          16:9 (Landscape)
        </button>
        <button
          onClick={() => setActiveTab('portrait')}
          className={`flex-1 py-2 text-xs font-medium text-center transition-colors ${activeTab === 'portrait' ? 'bg-gray-100 text-green-700' : 'text-gray-500 hover:bg-gray-50'}`}
        >
          9:16 (Portrait)
        </button>
      </div>

      {/* Visual Area (Video or Image) */}
      <div 
        className={`relative bg-gray-200 group w-full transition-all duration-300 ${activeTab === 'landscape' ? 'aspect-video' : 'aspect-[9/16]'}`}
      >
        {scene.isGeneratingVisuals ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 bg-gray-100 animate-pulse">
             <svg className="animate-spin h-8 w-8 text-green-700 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-xs font-medium">Render Visual...</span>
          </div>
        ) : getActiveVideo() ? (
          <video 
            src={getActiveVideo()} 
            controls 
            className="w-full h-full object-cover"
          />
        ) : getActiveImage() ? (
          <img 
            src={getActiveImage()} 
            alt={`Scene ${scene.id} ${activeTab}`} 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm">
            Menunggu generasi...
          </div>
        )}

        {/* Action Overlay for Image Mode */}
        {getActiveImage() && !getActiveVideo() && !isGeneratingActiveVideo() && (
          <div className="absolute top-2 right-2 flex flex-col gap-1">
            <button 
              onClick={handleCopyVideoJson}
              className="bg-black/50 hover:bg-black/70 text-white p-1.5 rounded text-[10px] text-right"
              title="Salin JSON Video"
            >
              Copy JSON
            </button>
            <button 
              onClick={handleCopyIndonesianPrompt}
              className="bg-black/50 hover:bg-black/70 text-white p-1.5 rounded text-[10px] text-right"
              title="Salin Prompt (Indo)"
            >
              Salin Prompt (ID)
            </button>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="p-4 flex flex-col flex-grow bg-white z-10">
        <div className="mb-2 flex justify-between items-center">
          <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-1 rounded">Scene {scene.sceneNumber}</span>
          {getActiveVideo() && (
             <a 
               href={getActiveVideo()} 
               download={`animation-scene-${scene.sceneNumber}-video.mp4`}
               className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1"
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                 <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
               </svg>
               Unduh Video
             </a>
          )}
        </div>
        
        <p className="text-sm text-gray-700 italic mb-4">"{scene.script}"</p>

        <div className="space-y-3 mt-auto">
          {/* Create Video Button */}
          {!getActiveVideo() && getActiveImage() && (
             <div className="space-y-2">
                 <button
                    onClick={handleDownloadImage}
                    className="w-full py-2 rounded-lg text-xs font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Simpan Foto
                 </button>
                 <button
                    onClick={() => onGenerateVideo(scene.id, activeTab === 'landscape' ? '16:9' : '9:16')}
                    disabled={isGeneratingActiveVideo()}
                    className={`w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 ${isGeneratingActiveVideo() ? 'bg-gray-100 text-gray-400' : 'bg-gray-900 text-white hover:bg-gray-800'}`}
                 >
                    {isGeneratingActiveVideo() ? (
                      <>
                        <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Membuat Video...
                      </>
                    ) : (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Buat Video (Veo)
                      </>
                    )}
                 </button>
             </div>
          )}

          {/* Audio Control (Only show if VO exists or generated) */}
          {scene.audioData && (
              <div className="pt-2 border-t flex items-center justify-between">
                 <div className="text-xs text-gray-500">
                   {scene.isGeneratingAudio ? "Membuat Suara..." : "Voice-Over Siap"}
                 </div>
                 
                 <button
                   onClick={playAudio}
                   disabled={scene.isGeneratingAudio}
                   className={`
                      flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all
                      ${isPlaying 
                           ? 'bg-red-100 text-red-600 hover:bg-red-200' 
                           : 'bg-black text-white hover:bg-gray-800'}
                   `}
                 >
                   {scene.isGeneratingAudio ? (
                     <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                   ) : isPlaying ? (
                     <>
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                         <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                       </svg>
                       Stop
                     </>
                   ) : (
                     <>
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                         <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                       </svg>
                       Play VO
                     </>
                   )}
                 </button>
              </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnimationCard;
