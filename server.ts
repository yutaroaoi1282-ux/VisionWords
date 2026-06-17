import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini Client Lazily/Safely
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY environment variable is not configured. Please add it to Settings > Secrets in AI Studio.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// 1. Single Word AI Details Generation Endpoint
app.post("/api/gemini/generate-word", async (req, res) => {
  try {
    const { word } = req.body;
    if (!word || typeof word !== "string") {
       res.status(400).json({ error: "English word parameter 'word' is required." });
       return;
    }

    const ai = getGeminiClient();
    const prompt = `Translate and analyze the English word or phrase: "${word.trim()}".
Provide detailed card content including part of speech, phonetics, primary Japanese meaning, a helpful mnemonic hint for memorization, an English example sentence, and its Japanese translation.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["word", "meaning", "partOfSpeech", "phonetic", "hint", "exampleEN", "exampleJA"],
          properties: {
            word: { type: Type.STRING, description: "The original English word" },
            meaning: { type: Type.STRING, description: "Clear Japanese definition/meaning" },
            partOfSpeech: { type: Type.STRING, description: "Part of speech (e.g., 名詞, 動詞, 形容詞, 副詞)" },
            phonetic: { type: Type.STRING, description: "Phonetic spelling or pronunciation guide (e.g. /ʌndərstænd/)" },
            hint: { type: Type.STRING, description: "Short mnemonic hint, word origin, or visual trigger to help memorize in Japanese" },
            exampleEN: { type: Type.STRING, description: "A simple, illustrative English example sentence using the word" },
            exampleJA: { type: Type.STRING, description: "Japanese translation of the example sentence" }
          }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("No response text received from Gemini.");
    }

    const resultData = JSON.parse(jsonText.trim());
    res.json(resultData);
  } catch (error: any) {
    console.error("Error in generate-word:", error);
    res.status(500).json({ 
      error: "AI generation failed", 
      details: error.message || String(error)
    });
  }
});

// 2. Bulk Word AI Details Generation Endpoint
app.post("/api/gemini/bulk-generate", async (req, res) => {
  try {
    const { words } = req.body;
    if (!words || !Array.isArray(words)) {
       res.status(400).json({ error: "An array of 'words' is required." });
       return;
    }

    const cleanWords = words.map(w => String(w).trim()).filter(w => w.length > 0).slice(0, 30);
    if (cleanWords.length === 0) {
       res.json({ cards: [] });
       return;
    }

    const ai = getGeminiClient();
    const prompt = `Translate and analyze these English words and return cards for each of them:
${cleanWords.join(", ")}

Generate details including word, translation, part of speech, phonetic spelling, hints/mnemonics, and a simple illustrative example.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["cards"],
          properties: {
            cards: {
              type: Type.ARRAY,
              description: "List of word cards generated",
              items: {
                type: Type.OBJECT,
                required: ["word", "meaning", "partOfSpeech", "phonetic", "hint", "exampleEN", "exampleJA"],
                properties: {
                  word: { type: Type.STRING, description: "The English word" },
                  meaning: { type: Type.STRING, description: "Japanese definition" },
                  partOfSpeech: { type: Type.STRING, description: "Part of speech in Japanese (e.g., 名詞, 動詞, etc.)" },
                  phonetic: { type: Type.STRING, description: "Phonetic pronunciation guide" },
                  hint: { type: Type.STRING, description: "Helpful Japanese memory hint or visual trigger" },
                  exampleEN: { type: Type.STRING, description: "Simple English example sentence using the word" },
                  exampleJA: { type: Type.STRING, description: "Japanese translation of the example sentence" }
                }
              }
            }
          }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("No response text received from Gemini.");
    }

    const resultData = JSON.parse(jsonText.trim());
    res.json(resultData);
  } catch (error: any) {
    console.error("Error in bulk-generate:", error);
    res.status(500).json({ 
      error: "Bulk AI generation failed", 
      details: error.message || String(error)
    });
  }
});

// Serve Frontend using Vite Dev Server in Dev or static files in Production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("Serving static assets from dist folder in productive mode.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[VisionWords] Full-stack server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Failed to start full-stack server:", err);
});
