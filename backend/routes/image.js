// ======================================================================
// 🖼️ ELISA — Enhanced Image Intelligence Suite v3.0
// Features: Vision, OCR, Code Analysis, Social Media Export, Multi-platform
// Author: Lucky 💙
// ======================================================================

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import Tesseract from "tesseract.js";
import { exec } from "child_process";

const router = express.Router();

// ======================================================================
// 🔑 API KEY (Embedded)
// ======================================================================
const OPENROUTER_KEY = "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";

// Models
const MODEL_VISION = "openai/gpt-4o-mini"; // Primary for vision, OCR, code
const MODEL_TEXT = "deepseek/deepseek-chat-v3.1:free"; // Captions, explanations
const MODEL_FALLBACK = "mistralai/mistral-nemo"; // Optional backup

// ======================================================================
// 📂 Upload Setup
// ======================================================================
const UPLOAD_DIR = path.resolve("./uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max
  fileFilter: (req, file, cb) => {
    const validTypes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
    if (validTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only JPG, PNG, WEBP images allowed"));
  },
});

// ======================================================================
// 💾 Memory Database
// ======================================================================
const MEMORY_FILE = path.resolve("./imagememory.json");
if (!fs.existsSync(MEMORY_FILE))
  fs.writeFileSync(MEMORY_FILE, JSON.stringify({ images: [] }, null, 2));

function readDB() {
  try {
    return JSON.parse(fs.readFileSync(MEMORY_FILE, "utf8"));
  } catch {
    return { images: [] };
  }
}

function writeDB(db) {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(db, null, 2));
}

// ======================================================================
// 🧠 AI Helper Functions
// ======================================================================
async function callOpenRouter(model, messages, max_tokens = 1000) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ 
      model, 
      messages, 
      max_tokens, 
      temperature: 0.7 
    }),
  });
  
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || "";
}

// Vision model with image input
async function analyzeImageWithVision(imageBase64, prompt) {
  const messages = [
    {
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${imageBase64}` }
        },
        {
          type: "text",
          text: prompt
        }
      ]
    }
  ];
  
  return await callOpenRouter(MODEL_VISION, messages, 1500);
}

// Text-only model
async function generateWithText(prompt) {
  const messages = [
    { role: "user", content: prompt }
  ];
  
  try {
    return await callOpenRouter(MODEL_TEXT, messages, 800);
  } catch (err) {
    console.log("⚠️ Using fallback model...");
    return await callOpenRouter(MODEL_FALLBACK, messages, 800);
  }
}

// ======================================================================
// 🔍 Image Analysis
// ======================================================================
async function analyzeImage(imagePath) {
  console.log("🔍 Analyzing image with Vision AI...");
  
  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString('base64');
  
  const prompt = `Analyze this image thoroughly and provide a JSON response with:
{
  "description": "detailed description of what you see",
  "objects": ["list", "of", "detected", "objects"],
  "scene": "type of scene (indoor/outdoor/nature/urban/etc)",
  "colors": "dominant color palette",
  "mood": "emotional atmosphere",
  "text_visible": "any text you can see in the image"
}

Return ONLY valid JSON, no markdown formatting.`;

  const response = await analyzeImageWithVision(base64Image, prompt);
  
  try {
    return JSON.parse(response.replace(/```json|```/g, "").trim());
  } catch (parseErr) {
    console.log("⚠️ JSON parse failed, using text response");
    return {
      description: response,
      objects: [],
      scene: "unknown",
      colors: "various",
      mood: "neutral",
      text_visible: ""
    };
  }
}

// ======================================================================
// 📝 OCR - Text Extraction
// ======================================================================
async function extractTextOCR(imgPath) {
  console.log("📝 Running OCR extraction...");
  try {
    const { data } = await Tesseract.recognize(imgPath, "eng");
    return (data.text || "").trim();
  } catch (err) {
    console.log("⚠️ OCR failed:", err.message);
    return "";
  }
}

// ======================================================================
// 💻 Code Detection & Analysis
// ======================================================================
async function detectAndAnalyzeCode(imageBase64, ocrText) {
  console.log("💻 Checking for code in image...");
  
  const codeKeywords = [
    "def ", "print(", "import ", "function ", "const ", "let ", "var ",
    "public ", "private ", "class ", "if(", "for(", "while(", 
    "#include", "return ", "=>", "{", "}", ";", "cout", "scanf"
  ];
  
  const hasCodeIndicators = codeKeywords.some(kw => 
    ocrText.toLowerCase().includes(kw.toLowerCase())
  );
  
  if (!hasCodeIndicators && ocrText.length < 10) {
    return null;
  }
  
  const prompt = `Analyze this image for code. Extract any code you see (handwritten or printed), identify the programming language, fix syntax errors, and explain what it does.

Respond with JSON:
{
  "hasCode": true/false,
  "language": "python/javascript/java/cpp/etc",
  "extractedCode": "the code as you see it",
  "fixedCode": "corrected version with proper syntax",
  "errors": ["list of errors found"],
  "explanation": "what this code does in simple terms",
  "improvements": ["suggestions for better code"]
}

Return ONLY valid JSON.`;

  try {
    const response = await analyzeImageWithVision(imageBase64, prompt);
    const analysis = JSON.parse(response.replace(/```json|```/g, "").trim());
    
    if (analysis.hasCode) {
      console.log(`✅ Code detected: ${analysis.language}`);
      return analysis;
    }
    return null;
  } catch (err) {
    console.log("⚠️ Code analysis failed:", err.message);
    return null;
  }
}

// ======================================================================
// ⚡ Code Execution Sandbox
// ======================================================================
function executeCode(code, language) {
  return new Promise((resolve) => {
    const timestamp = Date.now();
    let filePath, command;
    
    switch (language.toLowerCase()) {
      case "python":
        filePath = path.join(UPLOAD_DIR, `code_${timestamp}.py`);
        command = `python "${filePath}"`;
        break;
      case "javascript":
      case "js":
        filePath = path.join(UPLOAD_DIR, `code_${timestamp}.js`);
        command = `node "${filePath}"`;
        break;
      case "java":
        filePath = path.join(UPLOAD_DIR, `Code${timestamp}.java`);
        fs.writeFileSync(filePath, code);
        command = `javac "${filePath}" && java -cp "${UPLOAD_DIR}" Code${timestamp}`;
        break;
      default:
        return resolve({ 
          success: false, 
          output: `❌ Language '${language}' not supported. Supported: Python, JavaScript, Java` 
        });
    }
    
    fs.writeFileSync(filePath, code);
    
    exec(command, { timeout: 10000, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      // Cleanup
      try {
        fs.unlinkSync(filePath);
        if (language.toLowerCase() === "java") {
          const classFile = path.join(UPLOAD_DIR, `Code${timestamp}.class`);
          if (fs.existsSync(classFile)) fs.unlinkSync(classFile);
        }
      } catch {}
      
      if (error) {
        return resolve({
          success: false,
          output: `❌ Execution Error:\n${stderr || error.message}`
        });
      }
      
      resolve({
        success: true,
        output: stdout || "✅ Code executed successfully (no output)"
      });
    });
  });
}

// ======================================================================
// 📱 Social Media Caption Generation
// ======================================================================
async function generateSocialCaptions(description, mood, context) {
  console.log("📱 Generating social media captions...");
  
  const prompt = `Based on this image context, generate social media captions for different platforms.

Image: ${description}
Mood: ${mood}
Context: ${context}

Create captions for:
1. Instagram - emoji-rich, storytelling, 5-10 hashtags
2. LinkedIn - professional, motivational, thought-provoking
3. Twitter - concise, impactful, 1-2 hashtags, under 280 chars
4. Facebook - community-focused, longer narrative, engaging

Return as JSON:
{
  "instagram": "caption with emojis and hashtags",
  "linkedin": "professional caption",
  "twitter": "short impactful caption",
  "facebook": "longer engaging caption"
}`;

  try {
    const response = await generateWithText(prompt);
    return JSON.parse(response.replace(/```json|```/g, "").trim());
  } catch (err) {
    console.log("⚠️ Caption generation failed:", err.message);
    return {
      instagram: `${description} ✨ #ai #technology #innovation`,
      linkedin: `Insights on ${description}`,
      twitter: description.substring(0, 200),
      facebook: description
    };
  }
}

// ======================================================================
// 📊 ROUTE 1: Upload & Complete Analysis
// ======================================================================
router.post("/upload", upload.single("file"), async (req, res) => {
  const filePath = req.file.path;
  
  try {
    console.log(`\n📷 Processing: ${req.file.originalname}`);
    
    // Read image as base64
    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString('base64');
    
    // Step 1: Vision Analysis
    const visionAnalysis = await analyzeImage(filePath);
    
    // Step 2: OCR Text Extraction
    const ocrText = await extractTextOCR(filePath);
    
    // Step 3: Code Detection & Analysis
    let codeAnalysis = null;
    if (ocrText.length > 10 || visionAnalysis.text_visible) {
      codeAnalysis = await detectAndAnalyzeCode(base64Image, ocrText);
    }
    
    // Step 4: Generate Social Media Captions
    const socialCaptions = await generateSocialCaptions(
      visionAnalysis.description,
      visionAnalysis.mood,
      ocrText
    );
    
    // Save to database
    const db = readDB();
    const entry = {
      id: Date.now(),
      filename: req.file.originalname,
      uploadDate: new Date().toISOString(),
      
      // Vision Analysis
      description: visionAnalysis.description,
      objects: visionAnalysis.objects,
      scene: visionAnalysis.scene,
      colors: visionAnalysis.colors,
      mood: visionAnalysis.mood,
      
      // OCR
      ocrText: ocrText || visionAnalysis.text_visible || "",
      
      // Code Analysis
      hasCode: codeAnalysis ? true : false,
      codeLanguage: codeAnalysis?.language || null,
      extractedCode: codeAnalysis?.extractedCode || null,
      fixedCode: codeAnalysis?.fixedCode || null,
      codeErrors: codeAnalysis?.errors || [],
      codeExplanation: codeAnalysis?.explanation || null,
      codeImprovements: codeAnalysis?.improvements || [],
      
      // Social Media
      captions: socialCaptions
    };
    
    db.images.unshift(entry); // Add to beginning
    if (db.images.length > 50) db.images = db.images.slice(0, 50); // Keep last 50
    writeDB(db);
    
    // Cleanup
    fs.unlinkSync(filePath);
    
    console.log("✅ Analysis complete\n");
    
    res.json({ 
      success: true, 
      data: entry
    });
    
  } catch (err) {
    console.error("❌ Upload error:", err);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🆕 ROUTE 2: Analyze Code in Existing Image
// ======================================================================
router.post("/analyze-code", async (req, res) => {
  try {
    const { imageId } = req.body;
    
    const db = readDB();
    const image = db.images.find(img => img.id === parseInt(imageId));
    
    if (!image) {
      return res.status(404).json({ 
        success: false, 
        error: "Image not found" 
      });
    }
    
    console.log(`\n💻 Analyzing code for image: ${image.filename}`);
    
    // For this to work, we need to store the base64 image or regenerate it
    // Since we don't store base64, we'll use OCR text if available
    // In a production app, you'd want to store the image or base64
    
    const ocrText = image.ocrText || "";
    
    // Create a simple prompt for code detection without image
    const prompt = `Analyze the following text for code content:

"${ocrText}"

Determine if this contains code, and if so:
- Identify the programming language
- Extract the code
- Fix any syntax errors
- Explain what it does
- Suggest improvements

Respond with JSON:
{
  "hasCode": true/false,
  "language": "python/javascript/java/cpp/etc or null",
  "extractedCode": "the code or null",
  "fixedCode": "corrected version or null",
  "errors": ["list of errors or empty array"],
  "explanation": "what this code does or null",
  "improvements": ["suggestions or empty array"]
}

Return ONLY valid JSON.`;

    let codeAnalysis;
    
    try {
      const response = await generateWithText(prompt);
      codeAnalysis = JSON.parse(response.replace(/```json|```/g, "").trim());
    } catch (err) {
      console.log("⚠️ Code analysis failed, returning no code found");
      codeAnalysis = {
        hasCode: false,
        language: null,
        extractedCode: null,
        fixedCode: null,
        errors: [],
        explanation: null,
        improvements: []
      };
    }
    
    // Update database entry
    image.hasCode = codeAnalysis.hasCode;
    image.codeLanguage = codeAnalysis.language;
    image.extractedCode = codeAnalysis.extractedCode;
    image.fixedCode = codeAnalysis.fixedCode;
    image.codeErrors = codeAnalysis.errors;
    image.codeExplanation = codeAnalysis.explanation;
    image.codeImprovements = codeAnalysis.improvements;
    
    writeDB(db);
    
    console.log(codeAnalysis.hasCode 
      ? `✅ Code detected: ${codeAnalysis.language}` 
      : "ℹ️ No code found"
    );
    
    res.json({ 
      success: true, 
      data: {
        hasCode: codeAnalysis.hasCode,
        codeLanguage: codeAnalysis.language,
        extractedCode: codeAnalysis.extractedCode,
        fixedCode: codeAnalysis.fixedCode,
        codeErrors: codeAnalysis.errors,
        codeExplanation: codeAnalysis.explanation,
        codeImprovements: codeAnalysis.improvements
      }
    });
    
  } catch (err) {
    console.error("❌ Code analysis error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 💬 ROUTE 3: Ask Questions About Image
// ======================================================================
router.post("/ask", async (req, res) => {
  try {
    const { imageId, question } = req.body;
    
    if (!question) {
      return res.status(400).json({ 
        success: false, 
        error: "Question required" 
      });
    }
    
    const db = readDB();
    const image = db.images.find(img => img.id === parseInt(imageId));
    
    if (!image) {
      return res.status(404).json({ 
        success: false, 
        error: "Image not found" 
      });
    }
    
    const context = `Image Context:
Description: ${image.description}
Objects: ${image.objects.join(", ")}
Scene: ${image.scene}
Mood: ${image.mood}
Text: ${image.ocrText}

Question: ${question}

Provide a helpful, contextual answer based on the image information.`;

    const answer = await generateWithText(context);
    
    res.json({ 
      success: true, 
      answer 
    });
    
  } catch (err) {
    console.error("❌ Ask error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// ⚡ ROUTE 4: Execute Code
// ======================================================================
router.post("/execute-code", async (req, res) => {
  try {
    const { imageId, useFixed = true } = req.body;
    
    const db = readDB();
    const image = db.images.find(img => img.id === parseInt(imageId));
    
    if (!image || !image.hasCode) {
      return res.status(400).json({ 
        success: false, 
        error: "No code found in this image" 
      });
    }
    
    const codeToRun = useFixed ? image.fixedCode : image.extractedCode;
    
    if (!codeToRun) {
      return res.status(400).json({ 
        success: false, 
        error: "No code available to execute" 
      });
    }
    
    console.log(`⚡ Executing ${image.codeLanguage} code...`);
    
    const result = await executeCode(codeToRun, image.codeLanguage);
    
    res.json({ 
      success: result.success,
      output: result.output,
      codeUsed: useFixed ? "fixed" : "original"
    });
    
  } catch (err) {
    console.error("❌ Execute error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 📋 ROUTE 5: Export Options
// ======================================================================
router.post("/export", async (req, res) => {
  try {
    const { imageId, format, platform } = req.body;
    
    const db = readDB();
    const image = db.images.find(img => img.id === parseInt(imageId));
    
    if (!image) {
      return res.status(404).json({ 
        success: false, 
        error: "Image not found" 
      });
    }
    
    let exportData = "";
    
    switch (format) {
      case "description":
        exportData = image.description;
        break;
        
      case "full-analysis":
        exportData = `IMAGE ANALYSIS REPORT
Generated: ${new Date(image.uploadDate).toLocaleString()}
Filename: ${image.filename}

DESCRIPTION:
${image.description}

DETECTED OBJECTS:
${image.objects.join(", ")}

SCENE: ${image.scene}
COLORS: ${image.colors}
MOOD: ${image.mood}

EXTRACTED TEXT:
${image.ocrText || "None"}

${image.hasCode ? `CODE ANALYSIS:
Language: ${image.codeLanguage}
Explanation: ${image.codeExplanation}

EXTRACTED CODE:
${image.extractedCode}

FIXED CODE:
${image.fixedCode}

ERRORS FOUND:
${image.codeErrors.join("\n")}

IMPROVEMENTS:
${image.codeImprovements.join("\n")}
` : ""}`;
        break;
        
      case "social-caption":
        if (platform && image.captions[platform]) {
          exportData = image.captions[platform];
        } else {
          exportData = `SOCIAL MEDIA CAPTIONS

📸 INSTAGRAM:
${image.captions.instagram}

💼 LINKEDIN:
${image.captions.linkedin}

🐦 TWITTER:
${image.captions.twitter}

📘 FACEBOOK:
${image.captions.facebook}`;
        }
        break;
        
      case "code-only":
        if (image.hasCode) {
          exportData = `// ${image.codeLanguage} Code
// Extracted from: ${image.filename}

// ORIGINAL CODE:
${image.extractedCode}

// FIXED CODE:
${image.fixedCode}

// EXPLANATION:
// ${image.codeExplanation}`;
        } else {
          return res.status(400).json({ 
            success: false, 
            error: "No code in this image" 
          });
        }
        break;
        
      default:
        return res.status(400).json({ 
          success: false, 
          error: "Invalid format" 
        });
    }
    
    res.json({ 
      success: true, 
      data: exportData 
    });
    
  } catch (err) {
    console.error("❌ Export error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 📜 ROUTE 6: Get History
// ======================================================================
router.get("/history", (req, res) => {
  try {
    const db = readDB();
    res.json({ 
      success: true, 
      images: db.images 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🗑️ ROUTE 7: Delete Image
// ======================================================================
router.delete("/delete/:id", (req, res) => {
  try {
    const db = readDB();
    const id = parseInt(req.params.id);
    const initialLength = db.images.length;
    
    db.images = db.images.filter(img => img.id !== id);
    
    if (db.images.length === initialLength) {
      return res.status(404).json({ 
        success: false, 
        error: "Image not found" 
      });
    }
    
    writeDB(db);
    
    res.json({ 
      success: true, 
      message: "Image deleted successfully" 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
export default router;