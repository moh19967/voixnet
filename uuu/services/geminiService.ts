import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceSettings } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Using the dedicated TTS model
const MODEL_NAME = "gemini-2.5-flash-preview-tts";

export const generateSpeech = async (text: string, settings: VoiceSettings): Promise<string | null> => {
  try {
    let roleDefinition = "";
    let styleInstruction = "";
    let pacingInstruction = "Maintain a strictly consistent speed. Do not accelerate or rush through sentences. Pause naturally at punctuation.";

    // 1. Language & Role Logic
    if (settings.language === 'en') {
      roleDefinition = "You are a professional English voice actor. Read the text with a clear, standard accent. ";
    } else if (settings.language === 'fr') {
      roleDefinition = "You are a professional French voice actor. Read the text with a standard Metropolitan French accent. ";
    } else {
      // Arabic Logic
      roleDefinition = "You are a professional Arabic voice artist. ";
      
      // Dialect handling
      if (settings.dialect === 'dz') roleDefinition += "Speak in a clear Algerian dialect (Darija). ";
      else if (settings.dialect === 'eg') roleDefinition += "Speak in a clear Egyptian dialect (Masri). ";
      else if (settings.dialect === 'sa') roleDefinition += "Speak in a clear Saudi/Gulf dialect (Khaleeji). ";
      else if (settings.dialect === 'lb') roleDefinition += "Speak in a clear Levantine dialect (Shami). ";
      else roleDefinition += "Speak in perfect Modern Standard Arabic (Fusha) with correct grammar and diacritics. ";
    }

    // 2. Tone/Style Instructions (The Core Fix)
    switch (settings.tone) {
      case 'news':
        styleInstruction = `
          **STYLE: PROFESSIONAL NEWS ANCHOR (تعليق إخباري صحفي)**
          - Act as a senior news anchor on a major international channel (like Al Jazeera or BBC Arabic).
          - Tone: Authoritative, serious, objective, and formal.
          - Pacing: Measured and steady. Do not speak fast. Give weight to every word.
          - Intonation: Use the distinct falling intonation at the end of sentences typical of news reading.
          - No emotion: Keep the delivery neutral and factual.
        `;
        break;
      case 'education':
        styleInstruction = `
          **STYLE: ACADEMIC / EDUCATOR (تعليمي / أكاديمي)**
          - Act as a university professor or a kind teacher.
          - Tone: Calm, warm, clear, and encouraging.
          - Pacing: Slow and deliberate. Articulate every syllable clearly.
          - Intonation: Use upward inflection for questions and pauses to let concepts sink in.
          - Focus: Clarity and understanding are more important than speed.
        `;
        break;
      case 'sardi':
        styleInstruction = `
          **STYLE: DOCUMENTARY NARRATOR (سرد وثائقي)**
          - Act as a narrator for a high-budget documentary.
          - Tone: Deep, captivating, and sophisticated.
          - Pacing: Slow and deliberate. Allow time for the listener to absorb the information.
          - Intonation: Expressive but controlled.
        `;
        break;
      case 'story':
        styleInstruction = `
          **STYLE: STORYTELLER**
          - Tone: Dynamic, expressive, and dramatic.
          - Engagement: Use variation in pitch to reflect the mood of the story.
        `;
        break;
      case 'standard':
      default:
        styleInstruction = `
          **STYLE: NATURAL CONVERSATION**
          - Tone: Friendly, natural, and polite.
          - Pacing: Normal conversational speed.
        `;
        break;
    }

    // 3. Quality/Stability Instructions
    // This part specifically addresses the "speeding up" issue
    if (settings.quality === 'enhanced') {
      pacingInstruction += " Ensure ultra-realistic breathing patterns. The pacing must remain rock-solid from start to finish.";
    }

    // Construct the final prompt
    const finalPrompt = `
      ${roleDefinition}
      ${styleInstruction}
      
      **CRITICAL INSTRUCTIONS:**
      1. ${pacingInstruction}
      2. Do not change the tone or speed in the middle of the text.
      3. Do not add introductory words like "Here is the audio" or "Reading:".
      4. Just read the text below exactly as written.

      **TEXT TO READ:**
      ${text}
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [{ parts: [{ text: finalPrompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { 
              voiceName: settings.voiceName 
            },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (!base64Audio) {
      throw new Error("No audio data received from Gemini.");
    }

    return base64Audio;

  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};