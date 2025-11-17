// ======================================================================
// 🤖 AI Engine - Code Intelligence with OpenRouter Models
// Uses: Qwen 2.5 Coder → KatCoder → DeepCoder → DeepSeek R1
// ======================================================================

import fetch from "node-fetch";

// ======================================================================
// 🔑 Free OpenRouter Models (Updated with working API key)
// ======================================================================
const OPENROUTER_KEY = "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";

const MODELS = [
  {
    name: "qwen/qwen-2.5-coder-32b-instruct:free",
    priority: 1,
    type: "coding"
  },
  {
    name: "kwaipilot/kat-coder-pro:free",
    priority: 2,
    type: "coding"
  },
  {
    name: "agentica-org/deepcoder-14b-preview:free",
    priority: 3,
    type: "coding"
  },
  {
    name: "deepseek/deepseek-r1:free",
    priority: 4,
    type: "reasoning"
  }
];

// ======================================================================
// 🧠 Core AI Caller with Failover
// ======================================================================
async function callAI(messages, options = {}) {
  const sortedModels = [...MODELS].sort((a, b) => a.priority - b.priority);
  
  for (const model of sortedModels) {
    try {
      console.log(`🤖 Trying ${model.name.split('/')[1]}...`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENROUTER_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5000",
          "X-Title": "Code With Shani"
        },
        body: JSON.stringify({
          model: model.name,
          messages,
          temperature: options.temperature ?? 0.3,
          max_tokens: options.max_tokens ?? 2000
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`❌ ${model.name} failed: HTTP ${response.status} - ${errorText.slice(0, 100)}`);
        continue;
      }
      
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      
      if (!content || content.length < 10) {
        console.warn(`⚠ ${model.name} returned empty response`);
        continue;
      }
      
      console.log(`✅ ${model.name.split('/')[1]} success (${content.length} chars)`);
      return { text: content, model: model.name, success: true };
      
    } catch (error) {
      if (error.name === 'AbortError') {
        console.warn(`⏱ ${model.name} timeout`);
      } else {
        console.warn(`❌ ${model.name} error: ${error.message}`);
      }
      continue;
    }
  }
  
  throw new Error("All AI models failed");
}

// ======================================================================
// 🎯 1. Generate Code
// ======================================================================
export async function generateCode(prompt, language = "python") {
  console.log(`\n🤖 [AI] Generating ${language} code...`);
  
  const systemPrompt = `You are an expert ${language} programmer. Generate clean, well-commented, production-ready code.

Requirements:
- Write complete, runnable code
- Include helpful comments
- Follow best practices
- Handle edge cases
- Return ONLY the code, no markdown formatting`;

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: `Write ${language} code for: ${prompt}` }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.4, max_tokens: 2000 });
    
    // Clean markdown artifacts
    let code = result.text
      .replace(/```[\w]*\n?/g, "")
      .replace(/```$/g, "")
      .trim();
    
    // Generate explanation
    const explainPrompt = `Briefly explain in 2-3 sentences what this code does:\n\n${code}`;
    const explainResult = await callAI([
      { role: "user", content: explainPrompt }
    ], { max_tokens: 300 });
    
    console.log(`✅ Code generation successful`);
    
    return {
      code,
      explanation: explainResult.text,
      language
    };
  } catch (error) {
    console.error(`❌ Code generation failed: ${error.message}`);
    throw new Error(`AI generation failed: ${error.message}`);
  }
}

// ======================================================================
// 🔍 2. Explain Code
// ======================================================================
export async function explainCode(code, language = "auto") {
  console.log(`\n🔍 [AI] Explaining code...`);
  
  const messages = [
    {
      role: "system",
      content: "You are a code educator. Explain code clearly and concisely."
    },
    {
      role: "user",
      content: `Explain this ${language} code in detail:\n\n${code}\n\nProvide:\n1. Overall purpose\n2. Line-by-line breakdown\n3. Complexity analysis`
    }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.5, max_tokens: 1500 });
    
    console.log(`✅ Explanation generated`);
    
    return {
      explanation: result.text,
      detectedLanguage: language === "auto" ? detectLanguage(code) : language,
      lineByLine: extractLineByLine(result.text),
      complexity: extractComplexity(result.text)
    };
  } catch (error) {
    console.error(`❌ Explanation failed: ${error.message}`);
    throw new Error(`AI explanation failed: ${error.message}`);
  }
}

// ======================================================================
// 🔧 3. Fix Code
// ======================================================================
export async function fixCode(code, language = "auto", errorMessage = "") {
  console.log(`\n🔧 [AI] Fixing code...`);
  
  const systemPrompt = `You are a debugging expert. Fix broken or incomplete code while preserving original intent.`;
  
  const userPrompt = errorMessage
    ? `Fix this ${language} code that produces error: "${errorMessage}"\n\n${code}\n\nReturn:\n1. Fixed code\n2. Explanation of fixes\n3. List of errors found`
    : `Fix and complete this ${language} code:\n\n${code}\n\nReturn:\n1. Fixed code\n2. Explanation of changes\n3. Improvements made`;
  
  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.3, max_tokens: 2000 });
    
    // Extract fixed code (usually between code blocks)
    const codeMatch = result.text.match(/```[\w]*\n([\s\S]*?)```/);
    const fixedCode = codeMatch ? codeMatch[1].trim() : extractFirstCodeBlock(result.text);
    
    console.log(`✅ Code fixed successfully`);
    
    return {
      fixedCode,
      explanation: result.text,
      errorsFound: extractErrorsList(result.text),
      improvements: extractImprovements(result.text)
    };
  } catch (error) {
    console.error(`❌ Code fixing failed: ${error.message}`);
    throw new Error(`AI fix failed: ${error.message}`);
  }
}

// ======================================================================
// 🔄 4. Convert Language
// ======================================================================
export async function convertCode(code, fromLang, toLang) {
  console.log(`\n🔄 [AI] Converting ${fromLang} to ${toLang}...`);
  
  const messages = [
    {
      role: "system",
      content: `You are a code translation expert. Convert code from ${fromLang} to ${toLang} while preserving logic and functionality.`
    },
    {
      role: "user",
      content: `Convert this ${fromLang} code to ${toLang}:\n\n${code}\n\nProvide:\n1. Converted code\n2. Key differences\n3. Any gotchas`
    }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.3, max_tokens: 2000 });
    
    const codeMatch = result.text.match(/```[\w]*\n([\s\S]*?)```/);
    const convertedCode = codeMatch ? codeMatch[1].trim() : extractFirstCodeBlock(result.text);
    
    console.log(`✅ Conversion successful`);
    
    return {
      convertedCode,
      explanation: result.text,
      differences: extractDifferences(result.text)
    };
  } catch (error) {
    console.error(`❌ Conversion failed: ${error.message}`);
    throw new Error(`AI conversion failed: ${error.message}`);
  }
}

// ======================================================================
// 🐛 5. Debug Code
// ======================================================================
export async function debugCode(code, language, issue = "") {
  console.log(`\n🐛 [AI] Debugging code...`);
  
  const messages = [
    {
      role: "system",
      content: "You are a debugging assistant. Find and fix issues in code."
    },
    {
      role: "user",
      content: `Debug this ${language} code${issue ? ` (Issue: ${issue})` : ''}:\n\n${code}\n\nProvide:\n1. Issues found\n2. Suggested fixes\n3. Corrected code`
    }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.4, max_tokens: 1500 });
    
    console.log(`✅ Debug analysis complete`);
    
    return {
      issues: extractIssues(result.text),
      suggestions: extractSuggestions(result.text),
      fixedCode: extractFixedCode(result.text)
    };
  } catch (error) {
    console.error(`❌ Debugging failed: ${error.message}`);
    throw new Error(`AI debug failed: ${error.message}`);
  }
}

// ======================================================================
// 📋 6. Generate Boilerplate
// ======================================================================
export async function generateBoilerplate(projectType, language, features = []) {
  console.log(`\n📋 [AI] Generating boilerplate...`);
  
  const featuresStr = features.length ? features.join(", ") : "basic setup";
  
  const messages = [
    {
      role: "system",
      content: `You are a project scaffolding expert. Generate complete, production-ready project boilerplates.`
    },
    {
      role: "user",
      content: `Generate a ${projectType} project boilerplate in ${language} with features: ${featuresStr}.

Provide multiple files in this format:
FILE: filename.ext
\`\`\`
code here
\`\`\`

Include:
- Main entry file
- Configuration
- Dependencies/requirements
- README with setup instructions`
    }
  ];
  
  try {
    const result = await callAI(messages, { temperature: 0.4, max_tokens: 3000 });
    
    console.log(`✅ Boilerplate generated`);
    
    return {
      files: parseMultipleFiles(result.text),
      structure: extractStructure(result.text),
      instructions: extractInstructions(result.text)
    };
  } catch (error) {
    console.error(`❌ Boilerplate generation failed: ${error.message}`);
    throw new Error(`AI boilerplate failed: ${error.message}`);
  }
}

// ======================================================================
// 🛠 Helper Functions
// ======================================================================
function detectLanguage(code) {
  const patterns = {
    python: /def |import |from .* import|print\(/,
    javascript: /function |const |let |var |=>|console\./,
    java: /public class|public static void|System\.out/,
    cpp: /#include|std::|cout|cin/,
    c: /#include.*\.h|printf|scanf/,
    go: /func |package |import \(|fmt\./,
    rust: /fn |let mut|println!|use /,
    php: /<\?php|echo |function /,
    ruby: /def |puts |require |end$/m,
    swift: /func |var |let |import /
  };
  
  for (const [lang, pattern] of Object.entries(patterns)) {
    if (pattern.test(code)) return lang;
  }
  
  return "unknown";
}

function extractFirstCodeBlock(text) {
  const lines = text.split('\n');
  const codeLines = [];
  let inCode = false;
  
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode || (!line.trim().match(/^[\d.)\-*#]/))) {
      codeLines.push(line);
    }
  }
  
  return codeLines.join('\n').trim() || text.trim();
}

function extractLineByLine(text) {
  const matches = text.match(/Line \d+:.*$/gm);
  return matches || [];
}

function extractComplexity(text) {
  const match = text.match(/complexity[:\s]+O\([^)]+\)/i);
  return match ? match[0] : "Not specified";
}

function extractErrorsList(text) {
  const lines = text.split('\n');
  const errors = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/error|issue|problem|bug/i.test(line) && line.trim().length > 10) {
      errors.push(line.trim().replace(/^\d+\.\s*/, '').replace(/^[-*]\s*/, ''));
    }
  }
  
  return errors.slice(0, 5);
}

function extractImprovements(text) {
  const lines = text.split('\n');
  const improvements = [];
  
  for (const line of lines) {
    if (/improve|better|enhance|optimiz/i.test(line) && line.trim().length > 10) {
      improvements.push(line.trim().replace(/^\d+\.\s*/, '').replace(/^[-*]\s*/, ''));
    }
  }
  
  return improvements.slice(0, 5);
}

function extractDifferences(text) {
  const lines = text.split('\n');
  const diffs = [];
  
  for (const line of lines) {
    if (/difference|unlike|instead|whereas/i.test(line)) {
      diffs.push(line.trim());
    }
  }
  
  return diffs.slice(0, 5);
}

function extractIssues(text) {
  return extractErrorsList(text);
}

function extractSuggestions(text) {
  const lines = text.split('\n');
  const suggestions = [];
  
  for (const line of lines) {
    if (/suggest|recommend|should|try|consider/i.test(line) && line.trim().length > 15) {
      suggestions.push(line.trim().replace(/^\d+\.\s*/, '').replace(/^[-*]\s*/, ''));
    }
  }
  
  return suggestions.slice(0, 5);
}

function extractFixedCode(text) {
  const codeMatch = text.match(/```[\w]*\n([\s\S]*?)```/);
  return codeMatch ? codeMatch[1].trim() : "";
}

function parseMultipleFiles(text) {
  const files = [];
  const filePattern = /FILE:\s*(.+?)\n```[\w]*\n([\s\S]*?)```/g;
  let match;
  
  while ((match = filePattern.exec(text)) !== null) {
    files.push({
      filename: match[1].trim(),
      content: match[2].trim()
    });
  }
  
  // Fallback if no FILE: markers found
  if (files.length === 0) {
    const codeBlocks = text.match(/```[\w]*\n([\s\S]*?)```/g) || [];
    codeBlocks.forEach((block, idx) => {
      const content = block.replace(/```[\w]*\n|```$/g, '').trim();
      files.push({
        filename: `file${idx + 1}.txt`,
        content
      });
    });
  }
  
  return files;
}

function extractStructure(text) {
  const structMatch = text.match(/structure|tree|folder/i);
  if (!structMatch) return [];
  
  const lines = text.split('\n');
  const startIdx = lines.findIndex(l => /structure|tree|folder/i.test(l));
  
  if (startIdx === -1) return [];
  
  const structure = [];
  for (let i = startIdx + 1; i < Math.min(startIdx + 20, lines.length); i++) {
    const line = lines[i].trim();
    if (line && /[├─└│]|\.|\//. test(line)) {
      structure.push(line);
    }
  }
  
  return structure;
}

function extractInstructions(text) {
  const lines = text.split('\n');
  const instructions = [];
  let inInstructions = false;
  
  for (const line of lines) {
    if (/setup|install|run|usage|getting started/i.test(line)) {
      inInstructions = true;
    }
    if (inInstructions && line.trim().length > 10) {
      instructions.push(line.trim());
      if (instructions.length >= 10) break;
    }
  }
  
  return instructions.length ? instructions.join('\n') : "No instructions provided";
}