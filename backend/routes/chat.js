// ======================================================================
// 💬 ELISA — Complete Final Chat Router (WITH YOUTUBE SUPPORT)
// ======================================================================

import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { DateTime } from "luxon";

dotenv.config();
const router = express.Router();

// ----------------------------------------------------------------------
// 🔑 EMBEDDED API KEYS
// ----------------------------------------------------------------------
const EMBEDDED_MODELS = [
  {
    name: "alibaba/tongyi-deepresearch-30b-a3b:free",
    key: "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"
  },
  {
    name: "moonshotai/kimi-k2:free",
    key: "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"
  },
  {
    name: "mistralai/mistral-small-3.1-24b-instruct:free",
    key: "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"
  }
];

const NEWS_API_KEY = "pub_cd0ec16461704071ba55ed8062922edb";
const YOUTUBE_API_KEY = "AIzaSyDwdnHHPPhgDFn2xN3V_sx0ym7QFPbxczs";
const GOLDAPI_KEY = "goldapi-crtiismhu2xte1-io";
const HOLIDAY_API_KEY = "32496c55daa3454db67c9baf80d82cf4";

// ----------------------------------------------------------------------
// 🧠 Persistence Files
// ----------------------------------------------------------------------
const MEMORY_FILE = path.resolve("./memory.json");
const PERSONALITY_FILE = path.resolve("./personality.json");
const USER_PROFILE_FILE = path.resolve("./user_profile.json");

function loadMemory() {
  try {
    if (!fs.existsSync(MEMORY_FILE)) return [];
    const txt = fs.readFileSync(MEMORY_FILE, "utf8") || "[]";
    return JSON.parse(txt);
  } catch {
    return [];
  }
}

function saveMemory(mem) {
  try {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(mem.slice(-10), null, 2));
  } catch (e) {
    console.warn("⚠ Failed to write memory.json:", e.message);
  }
}

let memory = loadMemory();

function loadPersonality() {
  const fallback = {
    name: "ELISA",
    style: "warm, supportive, concise, gently playful",
    emoji_use: true,
    signoff: "🫶",
    languages: ["en", "hi", "kn", "ta", "te"],
  };
  try {
    if (!fs.existsSync(PERSONALITY_FILE)) {
      fs.writeFileSync(PERSONALITY_FILE, JSON.stringify(fallback, null, 2));
      return fallback;
    }
    const txt = fs.readFileSync(PERSONALITY_FILE, "utf8") || "{}";
    return { ...fallback, ...JSON.parse(txt) };
  } catch {
    return fallback;
  }
}

let persona = loadPersonality();

function loadUserProfile() {
  try {
    if (!fs.existsSync(USER_PROFILE_FILE)) return { name: null };
    const txt = fs.readFileSync(USER_PROFILE_FILE, "utf8") || "{}";
    return JSON.parse(txt);
  } catch {
    return { name: null };
  }
}

function saveUserProfile(profile) {
  try {
    fs.writeFileSync(USER_PROFILE_FILE, JSON.stringify(profile, null, 2));
  } catch (e) {
    console.warn("⚠ Failed to write user_profile.json:", e.message);
  }
}

let userProfile = loadUserProfile();

// ----------------------------------------------------------------------
// 🧰 Helper Functions
// ----------------------------------------------------------------------
const LANG_REGEX = {
  hi: /[\u0900-\u097F]/,
  kn: /[\u0C80-\u0CFF]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
};

function detectLang(text) {
  if (LANG_REGEX.hi.test(text)) return "hi";
  if (LANG_REGEX.kn.test(text)) return "kn";
  if (LANG_REGEX.ta.test(text)) return "ta";
  if (LANG_REGEX.te.test(text)) return "te";
  return "en";
}

function quickEmotion(text = "") {
  const t = text.toLowerCase();
  const score =
    (t.match(/\b(great|awesome|happy|excited|love|thank|nice|good)\b/g) || []).length -
    (t.match(/\b(sad|tired|upset|angry|annoyed|anxious|depressed|stress)\b/g) || []).length;
  
  let emotion = "neutral";
  if (score >= 1) emotion = "happy";
  if (score <= -1) emotion = "sad";
  if (/\b(angry|mad|furious|rage)\b/.test(t)) emotion = "angry";
  
  return { emotion, sentiment: Math.max(-3, Math.min(3, score)) };
}

function openTarget(url) {
  const platform = process.platform;
  try {
    if (platform === "win32") {
      exec(`start "" "${url}"`);
    } else if (platform === "darwin") {
      exec(`open "${url}"`);
    } else {
      exec(`xdg-open "${url}"`);
    }
    console.log(`🚀 Opened: ${url}`);
  } catch (e) {
    console.error("❌ open failed:", e);
  }
}

// ----------------------------------------------------------------------
// 🎵 YouTube Search & Play (NEW!)
// ----------------------------------------------------------------------
async function searchAndPlayYouTube(query) {
  try {
    console.log(`🎵 YouTube request: "${query}"`);
    
    // Extract song query from message
    let songQuery = query
      .toLowerCase()
      .replace(/^(play|listen to|search|open|show me)\s+/gi, '')
      .replace(/\s+(youtube|video|song|music|on youtube|in youtube)$/gi, '')
      .trim();
    
    if (songQuery.length < 3) {
      songQuery = query.replace(/play|youtube|song|music|video/gi, '').trim();
    }

    console.log(`🔍 Searching for: "${songQuery}"`);
    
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
            openTarget(videoUrl);
            return `🎵 Playing "${title}" on YouTube`;
          }
        }
      } catch (err) {
        console.warn("YouTube API failed, using search fallback");
      }
    }
    
    // Fallback to YouTube search
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(songQuery)}`;
    openTarget(searchUrl);
    return `🎵 Opening YouTube search for "${songQuery}"`;
    
  } catch (err) {
    console.error("YouTube error:", err);
    openTarget(`https://www.youtube.com`);
    return `🎵 Opening YouTube`;
  }
}

// ----------------------------------------------------------------------
// 🤖 AI Model Functions
// ----------------------------------------------------------------------
async function callOpenRouter(model, key, messages, opts = {}) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:5000/",
      "X-Title": "ELISA Chat",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.max_tokens ?? 450,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${model} HTTP ${res.status}: ${body.slice(0, 180)}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${model} returned empty`);
  return text;
}

async function callLLMWithFailover(messages, opts = {}) {
  for (const modelConfig of EMBEDDED_MODELS) {
    try {
      const out = await callOpenRouter(modelConfig.name, modelConfig.key, messages, opts);
      console.log(`✅ reply from ${modelConfig.name}`);
      return out;
    } catch (e) {
      console.warn(`⚠ ${modelConfig.name} failed: ${e.message}`);
    }
  }
  
  return "I'm having a little trouble responding right now. Please try again in a moment.";
}

// ----------------------------------------------------------------------
// 📅 Date/Time Functions
// ----------------------------------------------------------------------
function getAccurateDateTimeInfo(query) {
  const q = query.toLowerCase();
  const istNow = DateTime.now().setZone('Asia/Kolkata');
  
  console.log(`🕐 Luxon IST DateTime: ${istNow.toISO()}`);
  
  if (/which.*day/i.test(q) || /what.*day.*today/i.test(q) || /which.*is.*today/i.test(q)) {
    const dateStr = istNow.toFormat('EEEE, MMMM dd, yyyy');
    const timeStr = istNow.toFormat('hh:mm a');
    return `📅 Today is ${dateStr}\n🕐 Current Time: ${timeStr} IST`;
  }

  if (q.includes("today") && !q.includes("tomorrow")) {
    const dateStr = istNow.toFormat('EEEE, MMMM dd, yyyy');
    return `📅 Today is ${dateStr}.`;
  }

  if (q.includes("tomorrow")) {
    const tomorrow = istNow.plus({ days: 1 });
    const dateStr = tomorrow.toFormat('EEEE, MMMM dd, yyyy');
    return `📅 Tomorrow will be ${dateStr}.`;
  }

  if (q.includes("yesterday")) {
    const yesterday = istNow.minus({ days: 1 });
    const dateStr = yesterday.toFormat('EEEE, MMMM dd, yyyy');
    return `📅 Yesterday was ${dateStr}.`;
  }

  if (q.includes("time") && !q.includes("date")) {
    const timeStr = istNow.toFormat('hh:mm:ss a');
    return `🕐 Current time in India: ${timeStr} IST`;
  }

  if ((q.includes("date") && q.includes("time")) || q.includes("datetime")) {
    const dateStr = istNow.toFormat('EEEE, MMMM dd, yyyy');
    const timeStr = istNow.toFormat('hh:mm:ss a');
    return `📅 ${dateStr}\n🕐 Time: ${timeStr} IST`;
  }

  if (q.includes("date")) {
    const dateStr = istNow.toFormat('EEEE, MMMM dd, yyyy');
    return `📅 Today is ${dateStr}.`;
  }

  return null;
}

// ----------------------------------------------------------------------
// 💰 Gold Price
// ----------------------------------------------------------------------
async function getGoldPrice(query) {
  if (!GOLDAPI_KEY) {
    return "💰 Gold API is not configured.";
  }

  try {
    const res = await fetch("https://www.goldapi.io/api/XAU/INR", {
      headers: {
        "x-access-token": GOLDAPI_KEY,
        "Content-Type": "application/json"
      }
    });

    if (!res.ok) {
      if (res.status === 401) {
        return "💰 Gold API authentication failed.";
      }
      throw new Error(`Gold API error: ${res.status}`);
    }

    const data = await res.json();
    const price24k = data.price_gram_24k;
    const price22k = data.price_gram_22k;
    const price18k = data.price_gram_18k;

    const q = query.toLowerCase();

    if (q.includes("silver")) {
      try {
        const silverRes = await fetch("https://www.goldapi.io/api/XAG/INR", {
          headers: {
            "x-access-token": GOLDAPI_KEY,
            "Content-Type": "application/json"
          }
        });
        
        if (silverRes.ok) {
          const silverData = await silverRes.json();
          const silverPrice = silverData.price_gram_24k;
          
          const updateTime = DateTime.fromSeconds(silverData.timestamp).setZone('Asia/Kolkata');
          const istUpdateString = updateTime.toFormat('MMM dd, yyyy, hh:mm a');
          
          return `💎 Current Silver Price in India:\n\n✨ Silver: ₹${Math.round(silverPrice).toLocaleString('en-IN')} per gram\n\n📊 Last Updated: ${istUpdateString} IST`;
        }
      } catch (e) {
        console.error("Silver price fetch failed:", e);
      }
      return "💎 Silver price data is currently unavailable.";
    }

    const updateTime = DateTime.fromSeconds(data.timestamp).setZone('Asia/Kolkata');
    const istUpdateString = updateTime.toFormat('MMM dd, yyyy, hh:mm a');
    
    let response = "💰 Current Gold Prices in India:\n\n";
    response += `✨ 24K Gold: ₹${Math.round(price24k).toLocaleString('en-IN')} per gram\n`;
    response += `✨ 22K Gold: ₹${Math.round(price22k).toLocaleString('en-IN')} per gram\n`;
    response += `✨ 18K Gold: ₹${Math.round(price18k).toLocaleString('en-IN')} per gram\n`;
    response += `\n📊 Last Updated: ${istUpdateString} IST`;

    return response;

  } catch (e) {
    console.error("Gold API error:", e);
    return "💰 Unable to fetch gold prices at the moment.";
  }
}

// ----------------------------------------------------------------------
// 🗺 Distance Calculation
// ----------------------------------------------------------------------
async function getDistanceInfo(query) {
  try {
    const match = query.match(/(?:from|between)\s+(.+?)\s+to\s+(.+?)(?:\?|$)/i) ||
                  query.match(/(?:how far is|distance from)\s+(.+?)\s+(?:to|from)\s+(.+?)(?:\?|$)/i) ||
                  query.match(/(.+?)\s+to\s+(.+?)(?:\?|$)/i);
    
    if (!match) {
      return "🗺 Please specify two locations. For example: 'How far is Mysore from Bangalore?'";
    }

    const from = match[1].trim();
    const to = match[2].trim();

    console.log(`📍 Calculating distance from "${from}" to "${to}"`);

    const geocodeFrom = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(from)},India&format=json&limit=1`,
      { headers: { 'User-Agent': 'ELISA-Assistant/2.0' } }
    );

    const geocodeTo = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(to)},India&format=json&limit=1`,
      { headers: { 'User-Agent': 'ELISA-Assistant/2.0' } }
    );

    const fromData = await geocodeFrom.json();
    const toData = await geocodeTo.json();

    if (!fromData[0] || !toData[0]) {
      return `🗺 Sorry, I couldn't find one or both locations: "${from}" and "${to}".`;
    }

    const fromCoords = {
      lat: parseFloat(fromData[0].lat),
      lon: parseFloat(fromData[0].lon),
      name: fromData[0].display_name.split(',')[0]
    };

    const toCoords = {
      lat: parseFloat(toData[0].lat),
      lon: parseFloat(toData[0].lon),
      name: toData[0].display_name.split(',')[0]
    };

    const R = 6371;
    const dLat = (toCoords.lat - fromCoords.lat) * Math.PI / 180;
    const dLon = (toCoords.lon - fromCoords.lon) * Math.PI / 180;

    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(fromCoords.lat * Math.PI / 180) * 
      Math.cos(toCoords.lat * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    const hours = Math.floor(distance / 50);
    const minutes = Math.round((distance / 50 - hours) * 60);

    let timeStr = "";
    if (hours > 0) timeStr += `${hours} hour${hours > 1 ? 's' : ''}`;
    if (minutes > 0) {
      if (timeStr) timeStr += " and ";
      timeStr += `${minutes} minute${minutes > 1 ? 's' : ''}`;
    }
    if (!timeStr) timeStr = "less than a minute";

    let response = `🗺 Distance Information:\n\n`;
    response += `📍 From: ${fromCoords.name}\n`;
    response += `📍 To: ${toCoords.name}\n\n`;
    response += `🚗 Distance: ${Math.round(distance)} km (${Math.round(distance * 0.621371)} miles)\n`;
    response += `⏱ Estimated travel time by car: ${timeStr}\n`;
    response += `\n💡 Tip: Actual time may vary based on traffic.`;

    console.log(`✅ Distance calculated: ${Math.round(distance)} km`);
    return response;

  } catch (e) {
    console.error("Distance calculation error:", e);
    return "🗺 Unable to calculate distance at the moment.";
  }
}

// ----------------------------------------------------------------------
// 🌐 Realtime Info
// ----------------------------------------------------------------------
async function realtimeInfo(queryRaw) {
  const q = (queryRaw || "").toLowerCase();

  try {
    // Date/Time
    const isDateTimeQuery = (
      /\bwhat day is today\b/i.test(q) ||
      /\bwhich day is today\b/i.test(q) ||
      /\bwhat'?s the date\b/i.test(q) ||
      /\btoday'?s date\b/i.test(q) ||
      /\bcurrent time\b/i.test(q) ||
      /\btime now\b/i.test(q)
    );

    if (isDateTimeQuery) {
      const dateInfo = getAccurateDateTimeInfo(queryRaw);
      if (dateInfo) return dateInfo;
    }

    // Gold/Silver
    if ((q.includes("gold") || q.includes("silver")) && 
        (q.includes("rate") || q.includes("price") || q.includes("cost"))) {
      return await getGoldPrice(queryRaw);
    }

    // Distance
    if ((q.includes("distance") || q.includes("far")) && (q.includes("from") || q.includes("to"))) {
      return await getDistanceInfo(queryRaw);
    }

    // Weather
    if (q.includes("weather") || q.includes("temperature")) {
      const res = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=12.97&longitude=77.59&current_weather=true"
      );
      const data = await res.json();
      const temp = data?.current_weather?.temperature;
      return typeof temp === "number"
        ? `🌤 Current weather in Bangalore: ${temp}°C`
        : "Weather unavailable.";
    }

    // News
    if (q.includes("news") && NEWS_API_KEY) {
      const res = await fetch(
        `https://newsdata.io/api/1/news?apikey=${NEWS_API_KEY}&country=in&language=en`
      );
      const data = await res.json();
      const headlines = data?.results?.slice(0, 3)?.map(n => n.title).filter(Boolean);
      return headlines?.length
        ? `📰 Top headlines:\n- ${headlines.join("\n- ")}`
        : "No news found.";
    }

    return null;

  } catch (e) {
    console.error("realtime error:", e);
    return null;
  }
}

// ----------------------------------------------------------------------
// 🧠 Intent Detection (UPDATED WITH YOUTUBE)
// ----------------------------------------------------------------------
function detectIntent(text = "") {
  const t = text.toLowerCase();

  // ✅ YouTube - HIGHEST PRIORITY
  if (/(play|search|show|find|listen to).*?(song|music|video|youtube)/i.test(t) ||
      /(kannada|hindi|tamil|telugu|english).*(song|music)/i.test(t) ||
      /play.*on youtube/i.test(t)) {
    return "youtube";
  }

  // Date/Time
  const isDateTimeQuery = (
    /\bwhat day is today\b/i.test(t) ||
    /\bwhich day is today\b/i.test(t) ||
    /\btoday'?s date\b/i.test(t) ||
    /\bcurrent time\b/i.test(t)
  );
  if (isDateTimeQuery) return "datetime";

  // Gold/Silver
  if (/\b(gold|silver)\b/.test(t) && /\b(price|rate|cost)\b/.test(t)) {
    return "gold";
  }

  // Distance
  if ((/(distance|far)/i.test(t)) && (/(from|to)/i.test(t))) {
    return "distance";
  }

  // Commands (but NOT YouTube)
  if (/\b(open chrome|open vs code|open vscode)\b/.test(t)) {
    return "command";
  }

  // Realtime
  if (/\b(weather|temperature|news)\b/.test(t)) {
    return "realtime";
  }

  return "chat";
}

// ----------------------------------------------------------------------
// 💬 Main Chat Endpoint
// ----------------------------------------------------------------------
router.post("/chat", async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message) return res.status(400).json({ reply: "No message received." });

    const { emotion, sentiment } = quickEmotion(message);
    const lang = detectLang(message);
    const intent = detectIntent(message);

    console.log(`\n${"=".repeat(60)}`);
    console.log(`📨 User: "${message}"`);
    console.log(`🎯 Intent: ${intent} | 🌐 Lang: ${lang} | 😊 Emotion: ${emotion}`);
    console.log(`${"=".repeat(60)}\n`);

    // ---------- YouTube Intent ----------
    if (intent === "youtube") {
      console.log(`🎵 [YOUTUBE] Processing YouTube request`);
      const reply = await searchAndPlayYouTube(message);
      
      memory.push({ role: "user", content: message });
      memory.push({ role: "assistant", content: reply });
      saveMemory(memory);
      
      return res.json({
        reply,
        emotion: "excited",
        sentiment: 1,
        language: lang,
        suggestions: ["Play another song", "Open YouTube", "Search music"],
        actions: ["youtube"]
      });
    }

    // ---------- Realtime Info ----------
    if (intent === "realtime" || intent === "datetime" || intent === "gold" || intent === "distance") {
      console.log(`⚡ [MAIN] Calling realtimeInfo for intent: ${intent}`);
      const info = await realtimeInfo(message);
      
      if (info) {
        memory.push({ role: "user", content: message });
        memory.push({ role: "assistant", content: info });
        saveMemory(memory);
        
        return res.json({
          reply: info,
          emotion, 
          sentiment, 
          language: lang,
          suggestions: intent === "gold" ? ["Silver rate", "Gold trends"] :
                      intent === "datetime" ? ["Tomorrow's date", "Current time"] :
                      ["Weather", "News"],
          actions: ["realtime"]
        });
      }
    }

    // ---------- Commands ----------
    if (intent === "command") {
      let reply = "Okay.";
      const t = message.toLowerCase();
      
      if (t.includes("open youtube")) { 
        openTarget("https://www.youtube.com"); 
        reply = "Opening YouTube 🎬"; 
      }
      else if (t.includes("open chrome")) { 
        openTarget("https://www.google.com"); 
        reply = "Opening Chrome 🌐"; 
      }
      else if (t.includes("open vs code") || t.includes("open vscode")) { 
        try { 
          exec("code ."); 
          reply = "Opening VS Code 💻"; 
        } catch { 
          reply = "Couldn't open VS Code.";
        } 
      }

      memory.push({ role: "user", content: message });
      memory.push({ role: "assistant", content: reply });
      saveMemory(memory);
      
      return res.json({
        reply,
        emotion, 
        sentiment, 
        language: lang,
        suggestions: ["Open Gmail", "Show weather"],
        actions: ["command"]
      });
    }

    // ---------- Regular Chat ----------
    console.log(`💬 Using LLM for intent: ${intent}`);

    const memoryText = memory
      .slice(-10)
      .map(m => `${m.role === "user" ? "User" : "ELISA"}: ${m.content}`)
      .join("\n");

    const userName = userProfile.name ? `, ${userProfile.name}` : "";
    const systemPrompt = `
You are ${persona.name} — a ${persona.style} companion.
User emotion: ${emotion} (sentiment ${sentiment >= 0 ? "+" : ""}${sentiment}).
${userName ? `The user's name is ${userProfile.name}.` : ''}
Write in ${lang}. Keep replies 1–3 sentences.

Recent context:
${memoryText || "(no recent context)"}
`.trim();

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: message }
    ];

    const reply = await callLLMWithFailover(messages, { 
      temperature: 0.8, 
      max_tokens: 350 
    });

    memory.push({ role: "user", content: message });
    memory.push({ role: "assistant", content: reply });
    saveMemory(memory);

    return res.json({
      reply,
      emotion,
      sentiment,
      language: lang,
      suggestions: ["Play a song", "What day is tomorrow", "Current time"],
      actions: [intent]
    });

  } catch (err) {
    console.error("❌ /chat error:", err);
    res.status(500).json({
      reply: "Sorry, I encountered an error. Please try again.",
      emotion: "neutral",
      sentiment: 0,
      language: "en",
      suggestions: [],
      actions: []
    });
  }
});

// ----------------------------------------------------------------------
// 👤 User Profile Endpoints
// ----------------------------------------------------------------------
router.post("/user/setname", (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name) return res.status(400).json({ ok: false, error: "Name required" });

    userProfile.name = name;
    saveUserProfile(userProfile);

    const istNow = DateTime.now().setZone('Asia/Kolkata');
    const hour = istNow.hour;
    
    let greeting = "Hi";
    let emoji = "👋";

    if (hour < 12) {
      greeting = "Good Morning";
      emoji = "☀";
    } else if (hour < 18) {
      greeting = "Good Afternoon";
      emoji = "🌤";
    } else {
      greeting = "Good Evening";
      emoji = "🌙";
    }

    const message = `${greeting}, ${name} ${emoji}`;
    console.log(`👤 User name set: ${name}`);

    res.json({ ok: true, greeting: message, name });

  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.get("/user/profile", (req, res) => {
  res.json({ ok: true, profile: userProfile });
});

// ----------------------------------------------------------------------
// 🩺 Health Check
// ----------------------------------------------------------------------
router.get("/chat/health", (_, res) =>
  res.json({
    ok: true,
    persona: persona.name,
    memorySize: memory.length,
    userName: userProfile.name || null,
    models: {
      tongyi: true,
      kimi: true,
      mistral: true,
    },
    apis: {
      gold: !!GOLDAPI_KEY,
      news: !!NEWS_API_KEY,
      youtube: !!YOUTUBE_API_KEY,
    },
    timestamp: new Date().toISOString()
  })
);

// ----------------------------------------------------------------------
// 📋 Get Chat History
// ----------------------------------------------------------------------
router.get("/chat/history", (_, res) => {
  try {
    const history = memory.map((msg, idx) => ({
      id: idx + 1,
      role: msg.role,
      content: msg.content,
      timestamp: new Date().toISOString(),
    }));
    res.json({ ok: true, history });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ----------------------------------------------------------------------
// 🗑 Clear Chat History
// ----------------------------------------------------------------------
router.post("/chat/clear", (_, res) => {
  try {
    memory = [];
    saveMemory(memory);
    console.log("🗑 Chat history cleared");
    res.json({ ok: true, message: "Chat history cleared" });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ----------------------------------------------------------------------
// 📊 Statistics Endpoint
// ----------------------------------------------------------------------
router.get("/chat/stats", (_, res) => {
  try {
    res.json({
      ok: true,
      stats: {
        totalMessages: memory.length,
        userName: userProfile.name,
        persona: persona.name,
        languages: persona.languages,
        timestamp: new Date().toISOString()
      }
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ----------------------------------------------------------------------
// 🌍 Export Router
// ----------------------------------------------------------------------
export default router;