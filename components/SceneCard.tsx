
import React, { useState, useEffect, useRef } from 'react';
import { StoryScene } from '../types';

interface SceneCardProps {
  scene: StoryScene;
  onGenerateVideo: (sceneId: number) => void;
  onRegenerate: (sceneId: number, feedback: string) => void;
}

const SceneCard: React.FC<SceneCardProps> = ({ scene, onGenerateVideo, onRegenerate }) => {
  const [showPreview, setShowPreview] = useState(false);
  const [showJson, setShowJson] = useState(false);
  
  // Audio State
  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  
  // Regenerate State
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [feedback, setFeedback] = useState('');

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

  const handleDownloadImage = () => {
    if (scene.generatedImageUrl) {
      const link = document.createElement('a');
      link.href = scene.generatedImageUrl;
      link.download = `scene-${scene.id}-image.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const getJsonPrompt = () => {
    const jsonStructure = {
      title: scene.sceneTitle,
      prompt: `Professional product photography, portrait 9:16 aspect ratio. ${scene.visualDescription}`,
      negative_prompt: "low quality, blurry, text overlay, watermarks, distorted, ugly",
      aspect_ratio: "9:16",
      notes: "Generate with high fidelity to product reference."
    };
    return JSON.stringify(jsonStructure, null, 2);
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(getJsonPrompt());
    alert("JSON Prompt berhasil disalin ke clipboard!");
  };

  const submitRegenerate = () => {
    onRegenerate(scene.id, feedback);
    setShowRegenModal(false);
    setFeedback(''); // Reset input
  };

  return (
    <>
      <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-100 flex flex-col h-full relative">
        {/* Visual Area */}
        <div className="relative aspect-[9/16] bg-gray-200 group">
          {scene.isGeneratingImage ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 bg-gray-100 animate-pulse">
               <svg className="animate-spin h-8 w-8 text-green-700 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span className="text-xs font-medium">Sedang membuat gambar...</span>
            </div>
          ) : scene.generatedImageUrl ? (
            <>
              <img 
                src={scene.generatedImageUrl} 
                alt={scene.sceneTitle} 
                className="w-full h-full object-cover"
              />
              {/* Overlay Buttons */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button 
                  onClick={() => setShowPreview(true)}
                  className="bg-white text-gray-900 p-2 rounded-full hover:bg-gray-100 transition-colors"
                  title="Lihat Preview"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                <button 
                  onClick={handleDownloadImage}
                  className="bg-white text-gray-900 p-2 rounded-full hover:bg-gray-100 transition-colors"
                  title="Unduh Foto"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                <button 
                  onClick={() => setShowRegenModal(true)}
                  className="bg-white text-gray-900 p-2 rounded-full hover:bg-gray-100 transition-colors"
                  title="Regenerate (Buat Ulang)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
              Menunggu proses...
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="p-4 flex flex-col flex-grow">
          <div className="flex justify-between items-start mb-2">
            <h3 className="font-bold text-gray-900">{scene.sceneTitle}</h3>
            <button 
              onClick={() => setShowJson(!showJson)}
              className="text-xs text-gray-500 hover:text-green-700 underline"
            >
              {showJson ? 'Tutup JSON' : '{ JSON }'}
            </button>
          </div>

          {showJson ? (
            <div className="flex-grow mb-3 relative">
               <textarea 
                  readOnly
                  className="w-full h-32 p-2 text-xs font-mono bg-gray-50 border rounded text-gray-700 resize-none"
                  value={getJsonPrompt()}
               />
               <button 
                onClick={handleCopyJson}
                className="absolute top-2 right-2 bg-white border border-gray-300 rounded px-2 py-1 text-[10px] font-bold text-gray-600 hover:bg-gray-100"
               >
                 Salin
               </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-600 mb-3 flex-grow">{scene.marketingCopy}</p>
              
              <div className="flex flex-wrap gap-1 mb-4">
                {scene.hashtags.map((tag, idx) => (
                  <span key={idx} className="text-xs text-green-700 font-medium bg-green-50 px-2 py-1 rounded-full">
                    #{tag}
                  </span>
                ))}
              </div>
            </>
          )}

          {/* Audio & Video Actions */}
          <div className="mt-auto border-t pt-3 space-y-2">
            
            {/* Audio Control */}
            {(scene.audioData || scene.isGeneratingAudio) && (
              <div className="flex items-center justify-between bg-gray-50 p-2 rounded-lg mb-2">
                 <span className="text-[10px] font-bold text-gray-600">Voice Over</span>
                 <button
                   onClick={playAudio}
                   disabled={scene.isGeneratingAudio}
                   className={`
                      flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold transition-all
                      ${isPlaying 
                           ? 'bg-red-100 text-red-600 hover:bg-red-200' 
                           : 'bg-black text-white hover:bg-gray-800'}
                      ${scene.isGeneratingAudio ? 'opacity-70 cursor-wait' : ''}
                   `}
                 >
                   {scene.isGeneratingAudio ? '...' : isPlaying ? 'Stop' : 'Play'}
                 </button>
              </div>
            )}

            {scene.generatedImageUrl && !scene.generatedVideoUrl && !scene.isGeneratingVideo && (
               <div className="flex gap-2">
                  <button
                    onClick={handleDownloadImage}
                    className="flex-1 py-2 px-3 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1"
                  >
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Unduh Foto
                  </button>
               </div>
            )}

            {scene.generatedVideoUrl ? (
              <div>
                 <p className="text-xs font-bold text-gray-700 mb-1">Video Hasil:</p>
                 <video 
                  src={scene.generatedVideoUrl} 
                  controls 
                  className="w-full rounded-lg aspect-[9/16] object-cover"
                 />
                 <a 
                   href={scene.generatedVideoUrl} 
                   download={`scene-${scene.id}-video.mp4`}
                   className="block mt-2 text-center text-xs text-blue-600 hover:underline"
                 >
                   Unduh Video
                 </a>
              </div>
            ) : (
              <button
                onClick={() => onGenerateVideo(scene.id)}
                disabled={!scene.generatedImageUrl || scene.isGeneratingVideo}
                className={`
                  w-full py-2 px-3 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2
                  ${(!scene.generatedImageUrl || scene.isGeneratingVideo)
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                    : 'bg-gray-900 text-white hover:bg-gray-800'
                  }
                `}
              >
                {scene.isGeneratingVideo ? (
                  <>
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Membuat Video (Veo)...
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    Buat Video
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && scene.generatedImageUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowPreview(false)}>
          <div className="relative max-w-lg w-full max-h-[90vh] bg-white rounded-lg overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="absolute top-2 right-2 z-10">
               <button onClick={() => setShowPreview(false)} className="bg-black/50 text-white rounded-full p-1 hover:bg-black/70">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
               </button>
            </div>
            <img src={scene.generatedImageUrl} alt="Full Preview" className="w-full h-auto object-contain max-h-[80vh] bg-gray-900" />
             <div className="p-4 bg-white border-t">
               <h3 className="font-bold text-gray-900">{scene.sceneTitle}</h3>
               <p className="text-sm text-gray-600 mt-1 mb-2">{scene.marketingCopy}</p>
               <button 
                  onClick={handleCopyJson}
                  className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded border border-gray-300"
               >
                 Salin JSON Prompt
               </button>
             </div>
          </div>
        </div>
      )}

      {/* Regenerate Modal */}
      {showRegenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowRegenModal(false)}>
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
             <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
               <h3 className="font-bold text-gray-800">Regenerate (Buat Ulang)</h3>
               <button onClick={() => setShowRegenModal(false)} className="text-gray-400 hover:text-gray-600">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                 </svg>
               </button>
             </div>
             
             <div className="p-5">
               <p className="text-sm text-gray-600 mb-3">
                 Apakah hasil gambar kurang sesuai? Berikan instruksi perbaikan (feedback) agar AI dapat memperbaikinya.
               </p>
               <label className="block text-xs font-semibold text-gray-700 mb-1">Feedback / Instruksi</label>
               <textarea 
                 value={feedback}
                 onChange={(e) => setFeedback(e.target.value)}
                 placeholder="Contoh: Ubah pose model menghadap depan, atau buat pencahayaan lebih terang."
                 className="w-full h-24 p-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-black focus:border-black resize-none"
               />
             </div>

             <div className="p-4 border-t flex justify-end gap-2 bg-gray-50">
               <button 
                 onClick={() => setShowRegenModal(false)}
                 className="px-4 py-2 text-sm text-gray-600 font-medium hover:bg-gray-200 rounded-lg"
               >
                 Batal
               </button>
               <button 
                 onClick={submitRegenerate}
                 className="px-4 py-2 text-sm text-white font-medium bg-black hover:bg-gray-800 rounded-lg shadow-sm"
               >
                 Buat Ulang Gambar
               </button>
             </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SceneCard;
