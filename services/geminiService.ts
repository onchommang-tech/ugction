
import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";
import { GeneratedStoryResponse, GeneratedAnimationResponse, ContentType, CharacterReference, AnimationStyle, AnimationLanguage, AnimationAudience } from "../types";

// Helper to parse base64 string
const parseBase64 = (b64: string) => {
  const matches = b64.match(/^data:([^;]+);base64,(.+)$/);
  if (matches && matches.length === 3) {
    return {
      mimeType: matches[1],
      data: matches[2]
    };
  }
  // Fallback for raw base64 or unexpected format
  return {
    mimeType: 'image/jpeg',
    data: b64.includes(',') ? b64.split(',')[1] : b64
  };
};

// --- YUGISHI SERVICES ---

export const generateStoryBoard = async (
  productName: string,
  audience: string,
  contentType: ContentType,
  bgDesc: string,
  additionalBrief: string
): Promise<GeneratedStoryResponse> => {
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
    Bertindaklah sebagai creative director untuk agensi pemasaran terkemuka.
    Buatlah cerita visual berkesinambungan 4 adegan untuk sebuah produk.
    
    Nama Produk: ${productName}
    Target Audiens: ${audience}
    Kategori: ${contentType}
    Konteks Latar Belakang: ${bgDesc || "Latar belakang estetis yang sesuai"}
    
    INSTRUKSI TAMBAHAN / BRIEF SPESIFIK DARI USER:
    "${additionalBrief || "Tidak ada instruksi tambahan, buatlah semenarik mungkin."}"

    Cerita harus kohesif secara visual dan mengikuti instruksi tambahan di atas (jika ada).
    
    PENTING:
    - Output untuk 'sceneTitle', 'marketingCopy', dan 'hashtags' HARUS dalam BAHASA INDONESIA.
    - Gaya bahasa 'marketingCopy' harus KASUAL, santai, gaul, dan menarik (sesuai target audiens).
    - 'visualDescription' biarkan dalam Bahasa Inggris agar akurat untuk image generator.

    Kembalikan objek JSON dengan array 'scenes' yang berisi tepat 4 item.
    Setiap item harus memiliki:
    - sceneTitle: Judul singkat adegan (Bahasa Indonesia).
    - visualDescription: Prompt detail untuk generator gambar (Inggris). Deskripsikan pencahayaan, sudut pandang, dan aksi. Pastikan produk terlihat jelas.
    - marketingCopy: 2 kalimat deskripsi konten dan caption menarik (Bahasa Indonesia Kasual).
    - hashtags: Array berisi 3-5 hashtag relevan.
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      scenes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            sceneTitle: { type: Type.STRING },
            visualDescription: { type: Type.STRING },
            marketingCopy: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["sceneTitle", "visualDescription", "marketingCopy", "hashtags"],
        },
      },
    },
    required: ["scenes"],
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  });

  if (!response.text) throw new Error("Gagal membuat cerita.");
  return JSON.parse(response.text) as GeneratedStoryResponse;
};

// --- ANIMATION SERVICES ---

export const generateAnimationStoryboard = async (
  title: string,
  plot: string,
  charCount: number,
  language: AnimationLanguage,
  audience: AnimationAudience,
  includeBGM: boolean,
  includeVO: boolean,
  initialCount: number = 4
): Promise<GeneratedAnimationResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
    Create an animation storyboard based on the following input.
    Title: ${title}
    Plot: ${plot}
    Number of Characters: ${charCount}
    Target Language for Script: ${language}
    Target Audience: ${audience}
    Include Voice Over: ${includeVO}
    Include Background Music/SFX: ${includeBGM}
    
    Scene Count Requirement: Exactly ${initialCount} scenes.

    Tone Instructions:
    - The script/dialogue MUST be in ${language}.
    - The tone should be casual, natural, and specifically appropriate for ${audience}.
    - If 'Include Voice Over' is true, prioritize dialogue and interaction between characters.
    - If 'Include Background Music/SFX' is true, include sound effect cues in brackets e.g., [Sound of wind], [Upbeat music starts] within the script.

    Output Requirement:
    - Return exactly ${initialCount} scenes.
    - "script": The dialogue, narrator voice-over, and SFX cues (In ${language}).
    - "visualPrompt": Detailed visual description for image generation (English). Include character details and action.
    - "visualPromptID": Detailed visual description translated to Indonesian (Bahasa Indonesia).

    Return JSON format.
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      scenes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            script: { type: Type.STRING },
            visualPrompt: { type: Type.STRING },
            visualPromptID: { type: Type.STRING },
          },
          required: ["script", "visualPrompt", "visualPromptID"],
        },
      },
    },
    required: ["scenes"],
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  });

  if (!response.text) throw new Error("Gagal membuat storyboard animasi.");
  return JSON.parse(response.text) as GeneratedAnimationResponse;
};

export const extendAnimationStoryboard = async (
  title: string,
  newPlotAction: string,
  previousScriptContext: string,
  language: AnimationLanguage,
  audience: AnimationAudience,
  includeBGM: boolean,
  includeVO: boolean
): Promise<GeneratedAnimationResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
    Continue an existing animation storyboard.
    Title: ${title}
    Previous Context: ${previousScriptContext}
    
    New Action/Plot to Add: ${newPlotAction}
    
    Target Language for Script: ${language}
    Target Audience: ${audience}

    Tone Instructions:
    - The script/dialogue MUST be in ${language}.
    - Prioritize dialogue if Voice Over is enabled (${includeVO}).
    - Include SFX cues if BGM is enabled (${includeBGM}).

    Output Requirement:
    - Create 4 NEW scenes that follow the previous context.
    - "script": The dialogue or narrator voice-over (In ${language}).
    - "visualPrompt": Detailed visual description (English).
    - "visualPromptID": Detailed visual description (Bahasa Indonesia).

    Return JSON format.
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      scenes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            script: { type: Type.STRING },
            visualPrompt: { type: Type.STRING },
            visualPromptID: { type: Type.STRING },
          },
          required: ["script", "visualPrompt", "visualPromptID"],
        },
      },
    },
    required: ["scenes"],
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  });

  if (!response.text) throw new Error("Gagal melanjutkan storyboard.");
  return JSON.parse(response.text) as GeneratedAnimationResponse;
};

// --- SHARED GENERATION ---

export const generateSceneImage = async (
  prompt: string,
  productImageB64: string | null, 
  modelImageB64: string | null,
  modelName: string | null,
  bgImageB64?: string,
  feedback?: string,
  aspectRatio: "9:16" | "16:9" = "9:16",
  extraCharacters: CharacterReference[] = [],
  animationStyle?: AnimationStyle,
  previousSceneImageB64?: string
): Promise<string> => {
  
  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey && window.aistudio.openSelectKey) {
          await window.aistudio.openSelectKey();
      }
  }

  const imageAi = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const parts: any[] = [];

  // Construct Prompt
  let stylePrompt = "Professional cinematic shot";
  if (animationStyle) {
    stylePrompt = `${animationStyle} style artwork`;
    if (animationStyle === AnimationStyle.TWO_COLOR) {
      stylePrompt += ", minimal distinct two-color palette";
    }
  }

  let finalPrompt = `${stylePrompt}, ${aspectRatio} aspect ratio. ${prompt}.`;
  
  if (feedback) {
    finalPrompt += ` \n\nIMPORTANT REVISION REQUEST: ${feedback}. Please adjust the image based on this feedback.`;
  }

  if (previousSceneImageB64) {
    finalPrompt += ` \n\nCONTINUITY INSTRUCTION: Use the provided 'previous scene' image as a strict visual reference. Maintain the exact same character appearance, art style, and environment aesthetic as the previous scene.`;
    parts.push({ inlineData: parseBase64(previousSceneImageB64) });
  }

  // Handle Model/Character References
  // 1. Primary Model (Yugishi mode)
  if (modelImageB64) {
    finalPrompt += ` Use the first provided reference image for the main character.`;
    parts.push({ inlineData: parseBase64(modelImageB64) });
  } else if (modelName && modelName !== 'Manekin') {
    finalPrompt += ` The model is ${modelName}.`;
  }

  // 2. Extra Characters (For Animation Mode)
  // Logic: Iterate through extraCharacters. If image, add to parts. If text, add description to prompt.
  extraCharacters.forEach((char, index) => {
    const charLabel = `character ${index + 1}`; // Start at 1 for animation characters
    if (char.type === 'image' && char.image) {
      finalPrompt += ` Use reference image #${parts.length + 1} for ${charLabel}.`;
      parts.push({ inlineData: parseBase64(char.image) });
    } else if (char.type === 'text' && char.description) {
      finalPrompt += ` ${charLabel} description: ${char.description}.`;
    }
  });

  // 3. Product Reference (Optional for Animation)
  if (productImageB64) {
    finalPrompt += ` Ensure high fidelity to the product provided in the reference image. The product MUST appear in the generated image.`;
    parts.push({ inlineData: parseBase64(productImageB64) });
  }

  // 4. Background
  if (bgImageB64) {
    parts.push({ inlineData: parseBase64(bgImageB64) });
  }

  // Text Prompt
  parts.push({ text: finalPrompt });

  const response = await imageAi.models.generateContent({
    model: "gemini-3-pro-image-preview",
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: aspectRatio,
        imageSize: "1K"
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Gagal membuat gambar");
};

export const generateSceneVideo = async (
  imageB64: string,
  prompt: string,
  aspectRatio: "16:9" | "9:16" = "9:16"
): Promise<string> => {
  
  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey && window.aistudio.openSelectKey) {
          await window.aistudio.openSelectKey();
      }
  }

  const veoAi = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const parsedImage = parseBase64(imageB64);

  let operation = await veoAi.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt: `Cinematic movement, ${prompt}`,
    image: {
      imageBytes: parsedImage.data,
      mimeType: parsedImage.mimeType,
    },
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: aspectRatio
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await veoAi.operations.getVideosOperation({operation: operation});
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) throw new Error("Gagal membuat video");

  const vidResponse = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
  if (!vidResponse.ok) throw new Error("Gagal mengunduh video");
  
  const blob = await vidResponse.blob();
  return URL.createObjectURL(blob);
};

export const generateSpeech = async (text: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Clean text from SFX cues in brackets for speech generation e.g. [Sound of wind]
  const cleanText = text.replace(/\[.*?\]/g, '').trim();

  if (!cleanText) return ""; // Nothing to say

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: cleanText }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Gagal membuat suara.");
  
  return base64Audio;
};
