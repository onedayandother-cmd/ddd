import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface SoundEvent {
  label: 'people' | 'animals' | 'vehicles' | 'other';
  start: number;
  end: number;
  confidence: number;
}

export interface AudioAnalysis {
  counts: {
    people: number;
    animals: number;
    vehicles: number;
    other: number;
  };
  events: SoundEvent[];
}

export async function analyzeVideoAudio(fileBase64: string, mimeType: string): Promise<AudioAnalysis> {
  const model = "gemini-2.5-flash-native-audio-preview-12-2025"; // Best for audio tasks

  const prompt = `
    Analyze the audio of this video. 
    1. Identify all distinct sound events.
    2. Categorize them into: 'people' (talking, shouting), 'animals' (barking, meowing, etc.), 'vehicles' (engine, horn, tires), or 'other'.
    3. Provide the start and end timestamps for each event.
    4. Count the total occurrences of each category.
    
    Return the result strictly as a JSON object with this structure:
    {
      "counts": { "people": 0, "animals": 0, "vehicles": 0, "other": 0 },
      "events": [
        { "label": "people", "start": 1.2, "end": 4.5, "confidence": 0.95 },
        ...
      ]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: fileBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            counts: {
              type: Type.OBJECT,
              properties: {
                people: { type: Type.INTEGER },
                animals: { type: Type.INTEGER },
                vehicles: { type: Type.INTEGER },
                other: { type: Type.INTEGER },
              },
              required: ["people", "animals", "vehicles", "other"],
            },
            events: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  start: { type: Type.NUMBER },
                  end: { type: Type.NUMBER },
                  confidence: { type: Type.NUMBER },
                },
                required: ["label", "start", "end", "confidence"],
              },
            },
          },
          required: ["counts", "events"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as AudioAnalysis;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
}

export async function generateAIImage(prompt: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "1K"
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image generated");
  } catch (error) {
    console.error("Image Generation Error:", error);
    throw error;
  }
}

export async function generateAIVideo(prompt: string): Promise<string> {
  try {
    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("No video generated");

    const response = await fetch(downloadLink, {
      method: 'GET',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY || "",
      },
    });
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  } catch (error) {
    console.error("Video Generation Error:", error);
    throw error;
  }
}
