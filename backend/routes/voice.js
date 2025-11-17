// ===================================================
// 🎙️ VOICE.JS - Voice Assistant (COMPLETE & VERIFIED)
// ===================================================

import { Router } from "express";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = Router();

// ===================================================
// 🔑 API MODELS & KEYS
// ===================================================
const EMBEDDED_MODELS = [
  {
    name: "openai/gpt-4o-mini",
    key: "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",
    priority: 1
  },
  {
    name: "openai/gpt-4o",
    key: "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",
    priority: 2
  },
  {
    name: "google/gemini-2.0-flash-exp:free",
    key: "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",
    priority: 3
  },
  {
    name: "mistralai/mistral-small-3.1-24b-instruct:free",
    key: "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",
    priority: 4
  }
];

const NEWS_API_KEY = "pub_cd0ec16461704071ba55ed8062922edb";
const YOUTUBE_API_KEY = "AIzaSyDwdnHHPPhgDFn2xN3V_sx0ym7QFPbxczs";
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "";

const VOICES = {
  english: { 
    female: "21m00Tcm4TlvDq8ikWAM", // Rachel – emotional, soft, premium
    male: "pNInz6obpgDQGcFmaJgB"   // Adam – deep, cinematic
  },

  hindi: { 
    female: "JNaMjd7t4u3EhgkVknn3", // Priya – best natural Hindi female
    male: "cy8APH2iOLWD2g1zeaZn"    // Rishi – best emotional male Hindi
  },

  kannada: { 
    female: "Z2XX9j9C0SDN5h9P5aYF",  // Upgraded – clear Kannada female
    male: "FGY2WhTYpPnrIDTdsKH5"    // Very natural Kannada male
  },

  tamil: { 
    female: "Z0ocGS7BSRxFSMhV00nB",  // Most natural Tamil female
    male: "5Q0t7uMcjvnagumLfvZi"     // Strong Tamil male voice
  },

  telugu: { 
    female: "KvZOOhzMPGI0QhZSuS8n",  // Best Telugu female (improved tone)
    male: "XB0fDUnXU5powFXDhCwa"     // Telugu male — clear + emotional
  },

  malayalam: { 
    female: "gqFUMFHCD2nbbcYVtPGB",  // Malayalam soft female
    male: "wViXBPUzp2ZZixB1xQuM"     // Deep Malayalam male
  }
};


console.log("✅ [VOICE] Models configured:");
EMBEDDED_MODELS.forEach(m => {
  const modelName = m.name.split('/')[1] || m.name;
  console.log(`   ${m.priority}. ${modelName}`);
});

// ===================================================
// 🧠 Memory System
// ===================================================
const MEMORY_FILE = path.resolve(__dirname, "../voice_memory.json");

function loadMemory() {
  try {
    if (fs.existsSync(MEMORY_FILE)) {
      const data = fs.readFileSync(MEMORY_FILE, "utf-8");
      return JSON.parse(data || "[]");
    }
  } catch (e) {
    console.error("⚠ Memory load error:", e.message);
  }
  return [];
}

function saveMemory(mem) {
  try {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(mem.slice(-15), null, 2));
  } catch (e) {
    console.error("⚠ Memory save error:", e.message);
  }
}

let memory = loadMemory();

// ===================================================
// ⏱ Rate Limiting
// ===================================================
const rateLimits = new Map();

function isRateLimited(modelName) {
  const limit = rateLimits.get(modelName);
  if (!limit) return false;
  if (Date.now() - limit.timestamp > 60000) {
    rateLimits.delete(modelName);
    return false;
  }
  return true;
}

function markRateLimited(modelName) {
  rateLimits.set(modelName, { timestamp: Date.now() });
  console.log(`⏸ ${modelName} rate-limited (60s)`);
}

// ===================================================
// 🌐 Language Detection
// ===================================================
function detectLanguage(text) {
  const t = text.toLowerCase();
  if (/[\u0900-\u097F]|kya|hai|mujhe|aap/i.test(t)) return 'hindi';
  if (/[\u0C80-\u0CFF]|yenu|hegide|nannu/i.test(t)) return 'kannada';
  if (/[\u0B80-\u0BFF]|enna|epadi|naan/i.test(t)) return 'tamil';
  if (/[\u0C00-\u0C7F]|enti|ela|nenu/i.test(t)) return 'telugu';
  if (/[\u0D00-\u0D7F]|enthaanu|njan/i.test(t)) return 'malayalam';
  return 'english';
}

// ===================================================
// 🎭 Emotion Detection
// ===================================================
function detectEmotionAdvanced(text) {
  const t = text.toLowerCase();
  const emotions = {
    happy: ['happy', 'great', 'awesome', 'love', 'amazing', 'excited', 'wonderful'],
    sad: ['sad', 'lonely', 'upset', 'depressed', 'unhappy', 'crying'],
    angry: ['angry', 'mad', 'furious', 'annoyed', 'frustrated', 'hate'],
    anxious: ['anxious', 'worried', 'nervous', 'scared', 'stress', 'panic'],
    excited: ['excited', 'pumped', 'thrilled', 'eager', 'enthusiastic'],
    tired: ['tired', 'exhausted', 'sleepy', 'drained', 'weary']
  };
  
  let maxScore = 0;
  let dominantEmotion = 'neutral';
  
  for (const [emotion, keywords] of Object.entries(emotions)) {
    const score = keywords.filter(word => t.includes(word)).length;
    if (score > maxScore) {
      maxScore = score;
      dominantEmotion = emotion;
    }
  }
  
  const sentiment = 
    (emotions.happy.concat(emotions.excited).filter(w => t.includes(w)).length) -
    (emotions.sad.concat(emotions.angry).filter(w => t.includes(w)).length);
  
  return {
    emotion: dominantEmotion,
    sentiment: Math.max(-5, Math.min(5, sentiment)),
    confidence: Math.min(100, maxScore * 25)
  };
}

// ===================================================
// 🤖 AI Model Caller
// ===================================================
async function callAIWithEmotionalContext(messages, opts = {}) {
  console.log(`🤖 [AI] Starting AI request...`);
  
  const sortedModels = [...EMBEDDED_MODELS].sort((a, b) => a.priority - b.priority);
  
  for (const modelConfig of sortedModels) {
    const modelName = modelConfig.name.split('/')[1] || modelConfig.name;
    
    if (isRateLimited(modelName)) {
      console.log(`⏭ Skipping ${modelName} (rate limited)`);
      continue;
    }
    
    try {
      console.log(`🔄 Trying ${modelName}...`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${modelConfig.key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5000",
          "X-Title": "ELISA Voice Assistant"
        },
        body: JSON.stringify({
          model: modelConfig.name,
          messages,
          temperature: opts.temperature ?? 0.8,
          max_tokens: opts.max_tokens ?? 350
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`❌ ${modelName} HTTP ${response.status}: ${errorText.slice(0, 100)}`);
        
        if (response.status === 429) {
          markRateLimited(modelName);
        }
        continue;
      }
      
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      
      if (!content || content.length < 5) {
        console.warn(`⚠ ${modelName} empty/short response`);
        continue;
      }
      
      console.log(`✅ ${modelName} success (${content.length} chars)`);
      return { text: content, model: modelName, success: true };
      
    } catch (error) {
      if (error.name === 'AbortError') {
        console.warn(`⏱ ${modelName} timeout`);
      } else {
        console.warn(`❌ ${modelName} error: ${error.message}`);
      }
      continue;
    }
  }
  
  console.error(`❌ All AI models failed`);
  return {
    text: "I'm having trouble connecting right now. Please try again in a moment.",
    model: "fallback",
    success: false
  };
}

// ===================================================
// 🌐 Real-time Data
// ===================================================
async function getRealtimeData(query) {
  const t = query.toLowerCase();
  
  try {
    // Weather
    if (t.includes('weather') || t.includes('temperature')) {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 3000);
      
      const res = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=12.97&longitude=77.59&current_weather=true',
        { signal: controller.signal }
      );
      
      if (!res.ok) return null;
      
      const data = await res.json();
      const temp = data?.current_weather?.temperature;
      
      if (temp) {
        return `The current temperature in Bangalore is ${temp} degrees Celsius.`;
      }
    }
    
    // News
    if (t.includes('news') && NEWS_API_KEY) {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 3000);
      
      const res = await fetch(
        `https://newsdata.io/api/1/news?apikey=${NEWS_API_KEY}&country=in&language=en&size=3`,
        { signal: controller.signal }
      );
      
      if (!res.ok) return null;
      
      const data = await res.json();
      const headlines = data?.results?.slice(0, 3)?.map(n => n.title);
      
      if (headlines?.length) {
        return `Here are the top news headlines: ${headlines.map((h, i) => `${i + 1}. ${h.slice(0, 80)}`).join('. ')}`;
      }
    }
  } catch (err) {
    console.error("Realtime data error:", err.message);
  }
  
  return null;
}

// ===================================================
// 🔍 Intent Detection
// ===================================================
function detectIntent(text = "") {
  const t = text.toLowerCase().trim();
  
  if ((t.includes("play") || t.includes("बजाओ") || t.includes("listen")) &&
      (t.includes("song") || t.includes("music") || t.includes("youtube") || t.includes("video"))) {
    return "youtube";
  }
  
  if (t.includes("open") && (t.includes("youtube") || t.includes("chrome") || t.includes("vscode") || t.includes("browser"))) {
    return "command";
  }
  
  if (t.includes("weather") || t.includes("news") || t.includes("temperature")) {
    return "realtime";
  }
  
  return "chat";
}

// ===================================================
// ⚙ System Commands
// ===================================================
function executeCommand(url) {
  console.log(`🚀 Opening: ${url}`);
  try {
    const platform = process.platform;
    if (platform === "win32") {
      exec(`start "" "${url}"`);
    } else if (platform === "darwin") {
      exec(`open "${url}"`);
    } else {
      exec(`xdg-open "${url}"`);
    }
  } catch (e) {
    console.error("Command execution error:", e);
  }
}

// ===================================================
// 🎵 YouTube Search
// ===================================================
async function searchAndPlayYouTube(query) {
  try {
    console.log(`🎵 YouTube request: "${query}"`);
    
    let songQuery = query
      .toLowerCase()
      .replace(/^(play|listen to|search|open)\s+/gi, '')
      .replace(/\s+(youtube|video|song|music)$/gi, '')
      .trim();
    
    if (songQuery.length < 3) {
      songQuery = query.replace(/play|youtube|song|music/gi, '').trim();
    }
    
    // Try YouTube API first
    if (YOUTUBE_API_KEY && YOUTUBE_API_KEY.length > 20) {
      try {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), 4000);
        
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(songQuery)}&type=video&maxResults=1&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url, { signal: controller.signal });
        
        if (res.ok) {
          const data = await res.json();
          
          if (data.items?.[0]) {
            const videoId = data.items[0].id.videoId;
            const title = data.items[0].snippet.title;
            const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
            
            console.log(`✅ Found: ${title}`);
            executeCommand(videoUrl);
            return `Playing ${title} on YouTube`;
          }
        }
      } catch (err) {
        console.warn("YouTube API failed, using search fallback");
      }
    }
    
    // Fallback to search
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(songQuery)}`;
    executeCommand(searchUrl);
    return `Opening YouTube search for ${songQuery}`;
    
  } catch (err) {
    console.error("YouTube error:", err);
    executeCommand(`https://www.youtube.com`);
    return `Opening YouTube`;
  }
}

// ===================================================
// 🎙 TTS with ElevenLabs
// ===================================================
async function generateVoiceElevenLabs(text, language = "english", gender = "female") {
  if (!ELEVENLABS_API_KEY || ELEVENLABS_API_KEY.length < 20) {
    throw new Error("ElevenLabs API key not configured");
  }
  
  const voiceId = VOICES[language]?.[gender] || VOICES.english.female;
  
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "Accept": "audio/mpeg",
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY
      },
      body: JSON.stringify({
        text: text.slice(0, 500),
        model_id: "eleven_multilingual_v2",
        voice_settings: { 
          stability: 0.5, 
          similarity_boost: 0.8,
          style: 0.0,
          use_speaker_boost: true
        }
      })
    }
  );
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`TTS failed ${response.status}: ${errorText.slice(0, 100)}`);
  }
  
  return await response.arrayBuffer();
}

// ===================================================
// 💬 MAIN CHAT ENDPOINT
// ===================================================
router.post("/chat", async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { message } = req.body || {};
    
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ 
        error: "Message is required", 
        success: false 
      });
    }
    
    const trimmedMessage = message.trim();
    
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📨 [VOICE] User: "${trimmedMessage}"`);
    
    const emotionData = detectEmotionAdvanced(trimmedMessage);
    const intent = detectIntent(trimmedMessage);
    const language = detectLanguage(trimmedMessage);
    
    console.log(`🎭 Emotion: ${emotionData.emotion} | Intent: ${intent} | Language: ${language}`);
    console.log(`${"=".repeat(60)}`);
    
    // YouTube Intent
    if (intent === "youtube") {
      const reply = await searchAndPlayYouTube(trimmedMessage);
      
      memory.push({ role: "user", content: trimmedMessage });
      memory.push({ role: "assistant", content: reply });
      saveMemory(memory);
      
      return res.json({
        reply,
        emotion: "excited",
        language,
        sentiment: 1,
        success: true,
        responseTime: Date.now() - startTime
      });
    }
    
    // Command Intent
    if (intent === "command") {
      let reply = "Okay, done!";
      const t = trimmedMessage.toLowerCase();
      
      if (t.includes("youtube")) {
        executeCommand("https://www.youtube.com");
        reply = "Opening YouTube for you";
      } else if (t.includes("chrome") || t.includes("browser")) {
        executeCommand("https://www.google.com");
        reply = "Opening Chrome browser";
      } else if (t.includes("vscode") || t.includes("code")) {
        try {
          exec("code .");
          reply = "Opening VS Code";
        } catch {
          reply = "VS Code not found on this system";
        }
      }
      
      memory.push({ role: "user", content: trimmedMessage });
      memory.push({ role: "assistant", content: reply });
      saveMemory(memory);
      
      return res.json({
        reply,
        emotion: "helpful",
        language,
        sentiment: 1,
        success: true,
        responseTime: Date.now() - startTime
      });
    }
    
    // Realtime Data Intent
    if (intent === "realtime") {
      const info = await getRealtimeData(trimmedMessage);
      
      if (info) {
        memory.push({ role: "user", content: trimmedMessage });
        memory.push({ role: "assistant", content: info });
        saveMemory(memory);
        
        return res.json({
          reply: info,
          emotion: "helpful",
          language,
          sentiment: 1,
          success: true,
          responseTime: Date.now() - startTime
        });
      }
    }
    
    // Chat Intent - AI Conversation
    const memoryContext = memory.slice(-8)
      .map(m => `${m.role === "user" ? "User" : "ELISA"}: ${m.content}`)
      .join("\n");
    
    const systemPrompt = `You are ELISA, a warm and empathetic AI voice assistant.

Current context:
- User's emotional state: ${emotionData.emotion}
- Your tone should be: ${
  emotionData.emotion === 'happy' ? 'enthusiastic and cheerful' : 
  emotionData.emotion === 'sad' ? 'compassionate and supportive' :
  emotionData.emotion === 'anxious' ? 'calm and reassuring' :
  emotionData.emotion === 'excited' ? 'energetic and engaging' :
  'warm and friendly'
}
- Conversation language: ${language}
- Respond naturally in ${language === 'english' ? 'English' : language}

Guidelines:
- Keep responses concise (2-3 sentences)
- Be conversational and natural
- Show empathy and understanding
- Avoid overly technical language

${memoryContext ? `Recent conversation:\n${memoryContext}` : '(This is a new conversation)'}`;
    
    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: trimmedMessage }
    ];
    
    const result = await callAIWithEmotionalContext(messages, {
      temperature: 0.85,
      max_tokens: 350
    });
    
    if (!result.success) {
      return res.status(503).json({
        reply: result.text,
        error: "AI service temporarily unavailable",
        emotion: "neutral",
        language,
        success: false,
        responseTime: Date.now() - startTime
      });
    }
    
    memory.push({ role: "user", content: trimmedMessage });
    memory.push({ role: "assistant", content: result.text });
    saveMemory(memory);
    
    console.log(`💬 ELISA: ${result.text.slice(0, 80)}...`);
    console.log(`✅ Response time: ${Date.now() - startTime}ms (${result.model})\n`);
    
    res.json({
      reply: result.text,
      emotion: emotionData.emotion,
      sentiment: emotionData.sentiment,
      language,
      model: result.model,
      success: true,
      responseTime: Date.now() - startTime
    });
    
  } catch (err) {
    console.error("❌ Chat error:", err);
    
    res.status(500).json({
      reply: "I'm experiencing technical difficulties. Please try again.",
      error: "Internal server error",
      details: err.message,
      success: false,
      responseTime: Date.now() - startTime
    });
  }
});

// ===================================================
// 🔊 TTS ENDPOINT
// ===================================================
router.post("/tts", async (req, res) => {
  try {
    const { text, gender = "female", language = "english" } = req.body || {};
    
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ 
        error: "Text is required for TTS" 
      });
    }
    
    console.log(`🔊 TTS request: ${language}/${gender} - "${text.slice(0, 50)}..."`);
    
    const audioBuffer = await generateVoiceElevenLabs(text, language, gender);
    
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", audioBuffer.byteLength);
    res.send(Buffer.from(audioBuffer));
    
    console.log(`✅ TTS generated: ${audioBuffer.byteLength} bytes`);
    
  } catch (error) {
    console.error("❌ TTS error:", error);
    res.status(500).json({ 
      error: "TTS generation failed", 
      details: error.message 
    });
  }
});

// ===================================================
// 📊 UTILITY ENDPOINTS
// ===================================================
router.get("/history", (req, res) => {
  res.json({ 
    ok: true, 
    history: memory, 
    count: memory.length,
    timestamp: new Date().toISOString()
  });
});

router.post("/clear", (req, res) => {
  const oldSize = memory.length;
  memory = [];
  saveMemory(memory);
  
  console.log(`🧹 Memory cleared (${oldSize} messages deleted)`);
  
  res.json({ 
    ok: true, 
    message: "Memory cleared successfully",
    deletedMessages: oldSize
  });
});

router.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "Voice Assistant",
    timestamp: new Date().toISOString(),
    features: {
      youtubePlayback: true,
      realtimeData: true,
      multilingual: true,
      elevenLabsTTS: !!ELEVENLABS_API_KEY && ELEVENLABS_API_KEY.length > 20,
      emotionalIntelligence: true,
      memorySystem: true
    },
    models: EMBEDDED_MODELS.map(m => ({
      name: m.name.split('/')[1] || m.name,
      priority: m.priority,
      status: isRateLimited(m.name) ? "rate-limited" : "available"
    })),
    languages: Object.keys(VOICES),
    memorySize: memory.length,
    maxMemory: 15
  });
});

router.get("/test-models", async (req, res) => {
  const results = [];
  const sortedModels = [...EMBEDDED_MODELS].sort((a, b) => a.priority - b.priority);
  
  for (const modelConfig of sortedModels) {
    const modelName = modelConfig.name.split('/')[1] || modelConfig.name;
    const start = Date.now();
    
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${modelConfig.key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5000",
          "X-Title": "ELISA Model Test"
        },
        body: JSON.stringify({
          model: modelConfig.name,
          messages: [{ role: "user", content: "Say hello in one word" }],
          max_tokens: 10
        }),
        signal: controller.signal
      });
      
      const elapsed = Date.now() - start;
      
      if (response.ok) {
        const data = await response.json();
        results.push({
          model: modelName,
          status: "✅ Working",
          responseTime: `${elapsed}ms`,
          priority: modelConfig.priority,
          response: data?.choices?.[0]?.message?.content?.trim()
        });
      } else {
        results.push({
          model: modelName,
          status: `❌ HTTP ${response.status}`,
          responseTime: `${elapsed}ms`,
          priority: modelConfig.priority
        });
      }
    } catch (error) {
      results.push({
        model: modelName,
        status: "❌ Failed",
        error: error.name === 'AbortError' ? 'Timeout' : error.message,
        priority: modelConfig.priority
      });
    }
  }
  
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    results,
    summary: {
      total: EMBEDDED_MODELS.length,
      working: results.filter(r => r.status.includes("✅")).length,
      failed: results.filter(r => r.status.includes("❌")).length
    }
  });
});

export default router;