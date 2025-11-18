// ======================================================================
// 📸 OCR Engine - Extract Code from Images/PDFs
// Uses: Tesseract for OCR + OpenRouter Vision Models
// ======================================================================

import Tesseract from "tesseract.js";
import fetch from "node-fetch";
import fs from "fs";
import path from "path";
import pdf from "pdf-parse";
import dotenv from "dotenv";
dotenv.config();

// ======================================================================
// 🔑 Vision Model Configuration (Updated & Secured)
// ======================================================================
const OPENROUTER_KEY = process.env.OPENROUTER_OCR_KEY;
console.log("OCR Key Loaded:", !!OPENROUTER_KEY);

const VISION_MODEL = "qwen/qwen2-vl-7b-instruct:free";


// ======================================================================
// 🖼 Image Preprocessing (Optional - works without sharp)
// ======================================================================
async function preprocessImage(imagePath) {
  try {
    // Try to use sharp if available, otherwise skip
    const sharp = await import("sharp").catch(() => null);
    
    if (!sharp) {
      console.log("ℹ️ Sharp not available, using original image");
      return imagePath;
    }
    
    const outputPath = imagePath.replace(/\.(jpg|jpeg|png)$/i, "_processed.png");
    
    await sharp.default(imagePath)
      .grayscale()
      .normalize()
      .sharpen()
      .threshold(128)
      .toFile(outputPath);
    
    console.log("✅ Image preprocessed for better OCR");
    return outputPath;
    
  } catch (err) {
    console.warn("⚠ Preprocessing failed, using original:", err.message);
    return imagePath;
  }
}

// ======================================================================
// 👁 Vision AI Analysis (Qwen-VL for handwritten code)
// ======================================================================
async function analyzeWithVision(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');
    
    const messages = [
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:image/jpeg;base64,${base64Image}` }
          },
          {
            type: "text",
            text: `Extract ALL code from this image (handwritten or printed). Return ONLY the code with no explanations.

If the code appears incomplete, indicate with a comment.
Preserve indentation and formatting.
Detect the programming language.`
          }
        ]
      }
    ];
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
        "X-Title": "Code With Shani - OCR"
      },
      body: JSON.stringify({
        model: VISION_MODEL,
        messages,
        max_tokens: 2000,
        temperature: 0.2
      }),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Vision API error: ${response.status}`);
    }
    
    const data = await response.json();
    const extractedText = data?.choices?.[0]?.message?.content?.trim();
    
    if (!extractedText) {
      throw new Error("Vision model returned empty response");
    }
    
    console.log("✅ Vision AI extraction successful");
    return {
      code: cleanCodeExtraction(extractedText),
      isHandwritten: true,
      confidence: 85
    };
    
  } catch (err) {
    console.warn("⚠ Vision AI failed:", err.message);
    return null;
  }
}

// ======================================================================
// 🔤 Tesseract OCR (Fallback for printed code)
// ======================================================================
async function extractWithTesseract(imagePath) {
  try {
    console.log("📝 Running Tesseract OCR...");
    
    const { data } = await Tesseract.recognize(imagePath, "eng", {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          process.stdout.write(`   OCR Progress: ${Math.round(m.progress * 100)}%\r`);
        }
      }
    });
    
    const text = data.text.trim();
    
    if (!text || text.length < 10) {
      throw new Error("OCR produced minimal text");
    }
    
    console.log(`\n✅ Tesseract extracted ${text.length} characters`);
    
    return {
      code: text,
      isHandwritten: false,
      confidence: data.confidence || 70
    };
    
  } catch (err) {
    console.error("❌ Tesseract OCR failed:", err.message);
    return null;
  }
}

// ======================================================================
// 📸 Main: Extract Code from Image
// ======================================================================
export async function extractCodeFromImage(imagePath) {
  console.log(`\n📸 [OCR] Processing image: ${path.basename(imagePath)}`);
  
  // Step 1: Preprocess image (optional)
  const processedPath = await preprocessImage(imagePath);
  
  // Step 2: Try Vision AI first (best for handwritten)
  let result = await analyzeWithVision(processedPath);
  
  // Step 3: Fallback to Tesseract if Vision fails
  if (!result) {
    result = await extractWithTesseract(processedPath);
  }
  
  // Cleanup processed image
  if (processedPath !== imagePath && fs.existsSync(processedPath)) {
    try {
      fs.unlinkSync(processedPath);
    } catch (e) {
      console.warn("⚠ Failed to cleanup processed image");
    }
  }
  
  if (!result) {
    throw new Error("Both Vision AI and Tesseract failed to extract code");
  }
  
  // Detect language
  const language = detectLanguage(result.code);
  const isIncomplete = checkIfIncomplete(result.code);
  
  console.log(`✅ Code extracted: ${language} (${result.isHandwritten ? 'handwritten' : 'printed'})`);
  
  return {
    extractedCode: result.code,
    language,
    confidence: result.confidence,
    isHandwritten: result.isHandwritten,
    isIncomplete
  };
}

// ======================================================================
// 📄 Extract Code from PDF
// ======================================================================
export async function extractCodeFromPDF(pdfPath) {
  console.log(`\n📄 [OCR] Processing PDF: ${path.basename(pdfPath)}`);
  
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const data = await pdf(dataBuffer);
    const text = data.text.trim();
    
    if (!text || text.length < 20) {
      throw new Error("PDF contains minimal text");
    }
    
    console.log(`✅ PDF text extracted: ${text.length} characters`);
    
    // Detect if this is code
    const language = detectLanguage(text);
    
    if (language === "unknown") {
      throw new Error("PDF doesn't appear to contain code");
    }
    
    const isIncomplete = checkIfIncomplete(text);
    
    return {
      extractedCode: text,
      language,
      confidence: 90,
      isHandwritten: false,
      isIncomplete
    };
    
  } catch (err) {
    console.error("❌ PDF extraction failed:", err.message);
    throw new Error(`PDF processing failed: ${err.message}`);
  }
}

// ======================================================================
// 🛠 Helper Functions
// ======================================================================
function cleanCodeExtraction(text) {
  // Remove markdown code blocks
  let cleaned = text
    .replace(/```[\w]*\n?/g, "")
    .replace(/```$/g, "")
    .trim();
  
  // Remove common OCR artifacts
  cleaned = cleaned
    .replace(/[|｜]/g, "I")  // Fix pipe characters
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))  // Fix fullwidth numbers
    .replace(/\s{3,}/g, "  ")  // Normalize excessive spaces
    .trim();
  
  return cleaned;
}

function detectLanguage(code) {
  const patterns = {
    python: /def |import |from .* import|print\(|if __name__|class .+:\s*$/m,
    javascript: /function |const |let |var |=>|console\.|require\(|import .* from/,
    java: /public class|public static void|System\.out|import java\./,
    cpp: /#include|std::|cout|cin|namespace std/,
    c: /#include.*\.h|printf|scanf|int main\(/,
    go: /func |package |import \(|fmt\.|type .* struct/,
    rust: /fn |let mut|println!|use |impl /,
    php: /<\?php|echo |function |\$[a-z]/,
    ruby: /def |puts |require |attr_accessor/,  // FIXED: Removed invalid |end$/m
    swift: /func |var |let |import |struct /,
    kotlin: /fun |val |var |import |class /,
    typescript: /interface |type .* =|import .* from|: string|: number/,
    sql: /SELECT |INSERT |UPDATE |DELETE |FROM |WHERE |CREATE TABLE/i,
    html: /<html|<div|<head|<body|<script/i,
    css: /\{[\s\S]*:[^:]+;[\s\S]*\}/
  };
  
  for (const [lang, pattern] of Object.entries(patterns)) {
    if (pattern.test(code)) {
      return lang;
    }
  }
  
  // Check for common keywords
  if (/function|return|if|else|for|while/.test(code)) {
    return "javascript";  // Default guess
  }
  
  return "unknown";
}

function checkIfIncomplete(code) {
  // Check for incomplete patterns
  const incompletePatterns = [
    /\(\s*$/, // Unclosed parenthesis at end
    /\[\s*$/, // Unclosed bracket
    /\{\s*$/, // Unclosed brace
    /def\s+\w+\s*\(\s*$/m, // Incomplete function definition
    /if\s+.*:\s*$/m, // If statement without body
    /for\s+.*:\s*$/m, // For loop without body
    /while\s+.*:\s*$/m, // While loop without body
    /class\s+\w+\s*:\s*$/m // Class without body
  ];
  
  return incompletePatterns.some(pattern => pattern.test(code));
}