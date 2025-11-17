import React, { useState, useEffect } from "react";
import "./PdfAnalyzer.css";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, Legend
} from "recharts";

export default function PdfAnalyzer() {
  const API_BASE = "http://localhost:5000";


  // Core state
  const [file, setFile] = useState(null);
  const [summary, setSummary] = useState("");
  const [tone, setTone] = useState("");
  const [emotion, setEmotion] = useState({});
  const [insights, setInsights] = useState(null);
  const [sections, setSections] = useState([]);
  const [history, setHistory] = useState([]);
  const [activeId, setActiveId] = useState(null);

  // Q&A
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  // Compare modal
  const [showCompare, setShowCompare] = useState(false);
  const [file1, setFile1] = useState(null);
  const [file2, setFile2] = useState(null);
  const [compareResult, setCompareResult] = useState("");

  // Analytics
  const [analytics, setAnalytics] = useState(null);
  const [showAnalytics, setShowAnalytics] = useState(false);

  // UI
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("en");

  // Load history
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/pdf/history`);
      const data = await res.json();
      if (data.ok) setHistory(data.items);
    } catch (err) {
      console.error("Failed to fetch history:", err);
    }
  };

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== "application/pdf") {
      setError("Please upload a PDF file.");
      return;
    }
    setError("");
    setFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const f = e.dataTransfer?.files?.[0];
    if (f && f.type === "application/pdf") {
      setFile(f);
      setError("");
    } else {
      setError("Please drop a valid PDF file");
    }
  };

  const uploadAndAnalyze = async () => {
    if (!file) {
      setError("Please select a PDF first");
      return;
    }
    
    setLoading(true);
    setError("");
    setSummary("");
    setAnswer("");
    setAudioUrl("");
    setAnalytics(null);
    setShowAnalytics(false);

    const form = new FormData();
    form.append("file", file);
    form.append("lang", language);

    try {
      const res = await fetch(`${API_BASE}/api/pdf/upload`, { 
        method: "POST", 
        body: form 
      });
      
      const data = await res.json();
      
      if (!data.ok) throw new Error(data.error || "Upload failed");
      
      setActiveId(data.id);
      setSummary(data.summary);
      setTone(data.tone);
      setEmotion(data.emotion);
      setInsights(data.insights);
      setSections(data.sections);
      
      // Refresh history
      fetchHistory();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const askQuestion = async () => {
    if (!activeId || !question.trim()) return;
    
    setAnswer("🤔 Thinking...");
    setAudioUrl("");
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: activeId, question }),
      });
      
      const data = await res.json();
      setAnswer(data.answer || "No response");
      
      // Optional: Speak answer
      if (data.answer) speakText(data.answer);
    } catch (err) {
      setAnswer("❌ Failed to get answer");
    }
  };

  // 🎤 Voice input (Web Speech API)
  const askByVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setAnswer("⚠️ Voice not supported in this browser");
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.lang = language === "en" ? "en-US" : "hi-IN";
    recognition.interimResults = false;
    
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setQuestion(transcript);
      setTimeout(askQuestion, 300);
    };
    
    recognition.onerror = () => {
      setAnswer("❌ Voice recognition error");
    };
    
    recognition.start();
  };

  // 🔊 Text-to-Speech (Web Speech API)
  const speakText = (text) => {
    if (!text) return;
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "en" ? "en-US" : "hi-IN";
    utterance.rate = 0.9;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };

  // Voice Q&A (Backend-based)
  const askVoiceQuestion = async () => {
    if (!activeId || !question.trim()) return;

    setAnswer("🎧 Generating voice response...");
    setAudioUrl("");

    try {
      const res = await fetch(`${API_BASE}/api/pdf/ask-voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeId,
          question,
          voice: "Bella", // Default voice (can be customized later)
        }),
      });

      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Voice Q&A failed");

      setAnswer(data.answer || "No response");
      if (data.audioUrl) {
        const fullAudioUrl = `${API_BASE}${data.audioUrl}`;
        setAudioUrl(fullAudioUrl);
        const audio = new Audio(fullAudioUrl);
        audio.play();
      }
    } catch (err) {
      console.error("Voice Q&A Error:", err);
      setAnswer("❌ Voice Q&A failed.");
    }
  };

  // 💾 Export summary as .txt
  const exportSummaryTxt = async () => {
    if (!activeId) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/export/${activeId}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `elisa_summary_${activeId}.txt`;
      a.click();
    } catch (err) {
      setError("Export failed");
    }
  };

  // 📊 Fetch analytics
  const fetchAnalytics = async () => {
    if (!activeId) return;
    
    setLoading(true);
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/insights/${activeId}`);
      const data = await res.json();
      
      if (data.ok) {
        setAnalytics(data.analytics);
        setShowAnalytics(true);
      }
    } catch (err) {
      setError("Analytics failed");
    } finally {
      setLoading(false);
    }
  };

  // 🆚 Compare PDFs
  const comparePDFs = async () => {
    if (!file1 || !file2) {
      setCompareResult("Please select both files");
      return;
    }
    
    const form = new FormData();
    form.append("file1", file1);
    form.append("file2", file2);
    
    setCompareResult("⏳ Comparing...");
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/compare`, { 
        method: "POST", 
        body: form 
      });
      
      const data = await res.json();
      setCompareResult(data.comparison || "No result");
    } catch (err) {
      setCompareResult("❌ Comparison failed");
    }
  };

  // 📥 Download tables as CSV
  const downloadCSV = async () => {
    if (!activeId) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/data?format=csv`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json", 
          "Accept": "text/csv" 
        },
        body: JSON.stringify({ id: activeId }),
      });
      
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `elisa_tables_${Date.now()}.csv`;
      a.click();
    } catch (err) {
      setError("CSV export failed");
    }
  };

  // Select from history
  const selectHistory = async (id) => {
    setActiveId(id);
    setLoading(true);
    setAnswer("");
    setAudioUrl("");
    setAnalytics(null);
    setShowAnalytics(false);
    
    try {
      const res = await fetch(`${API_BASE}/api/pdf/history/${id}`);
      const data = await res.json();
      
      if (data.ok) {
        setSummary(data.summary);
        setTone(data.tone);
        setEmotion(data.emotion);
        setInsights(data.insights);
        setSections(data.sections);
      }
    } catch (err) {
      setError("Failed to load document");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pdf-root">
      {/* ===== Left Sidebar: History ===== */}
      <aside className="pdf-history">
        <h2>📚 History</h2>
        <div className="pdf-history-list">
          {history.length === 0 && (
            <p className="empty-state">No documents yet</p>
          )}
          {history.map((h) => (
            <div
              key={h.id}
              onClick={() => selectHistory(h.id)}
              className={`pdf-history-item ${h.id === activeId ? "active" : ""}`}
            >
              <p className="filename">{h.filename}</p>
              <small className="doctype">{h.docType}</small>
              <small className="date">{new Date(h.date).toLocaleDateString()}</small>
            </div>
          ))}
        </div>
      </aside>

      {/* ===== Main Content ===== */}
      <main className="pdf-main">
        <h1 className="title-glow">⚡ ELISA PDF Intelligence</h1>

        {/* Language Selector */}
        <div className="lang-selector">
          <label>Language:</label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="en">English</option>
            <option value="hi">हिंदी (Hindi)</option>
            <option value="es">Español</option>
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
          </select>
        </div>

        {/* Upload Zone */}
        <div
          className={`upload-zone ${dragActive ? "drag-active" : ""}`}
          onDragEnter={() => setDragActive(true)}
          onDragLeave={() => setDragActive(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <input 
            type="file" 
            accept=".pdf" 
            id="pdf-input" 
            onChange={handleFile} 
            hidden 
          />
          <label htmlFor="pdf-input" className="upload-label">
            {file ? `📄 ${file.name}` : "📤 Drag & drop PDF or click to browse"}
          </label>
        </div>

        {/* Action Buttons */}
        <div className="buttons">
          <button 
            className="btn primary" 
            onClick={uploadAndAnalyze} 
            disabled={loading || !file}
          >
            {loading ? "⏳ Analyzing..." : "🚀 Analyze PDF"}
          </button>
          
          {file && (
            <button className="btn secondary" onClick={() => setFile(null)}>
              🗑️ Clear
            </button>
          )}
          
          {activeId && (
            <>
              <button className="btn secondary" onClick={fetchAnalytics}>
                📊 Analytics
              </button>
              <button className="btn secondary" onClick={downloadCSV}>
                📥 Export CSV
              </button>
              <button className="btn secondary" onClick={exportSummaryTxt}>
                💾 Export Summary
              </button>
            </>
          )}
          
          <button className="btn secondary" onClick={() => setShowCompare(true)}>
            🆚 Compare PDFs
          </button>
        </div>

        {/* Error Message */}
        {error && <div className="error-msg">❌ {error}</div>}

        {/* Summary */}
        {summary && (
          <div className="glass-card">
            <div className="card-head">
              <h3>📝 Summary</h3>
              <button className="chip-btn" onClick={() => speakText(summary)}>
                🔊 Listen
              </button>
            </div>
            <div className="summary-content">{summary}</div>
          </div>
        )}

        {/* Tone + Emotion */}
        {tone && (
          <div className="tone-emotion">
            <div className="chip tone">🎭 {tone}</div>
            {emotion?.emotion && (
              <div className="chip emotion">
                💫 {emotion.emotion} ({emotion.confidence}%)
              </div>
            )}
          </div>
        )}

        {/* Insights */}
        {insights && (
          <div className="glass-card">
            <h3>💡 Insights</h3>
            <div className="insight-grid">
              <div className="insight-item">
                <strong>Type:</strong> {insights.docType}
              </div>
              <div className="insight-item">
                <strong>Keywords:</strong> {insights.keywords?.join(", ") || "None"}
              </div>
            </div>
            
            {insights.recommendations?.length > 0 && (
              <>
                <h4>Recommendations:</h4>
                <ul className="recommendations">
                  {insights.recommendations.map((r, i) => (
                    <li key={i}>➡️ {r}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {/* Sections */}
        {sections?.length > 0 && (
          <div className="glass-card">
            <h3>📑 Section Summaries</h3>
            <div className="sections-list">
              {sections.map((s) => (
                <div key={s.page} className="section-item">
                  <strong>Page {s.page}:</strong>
                  <p>{s.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Q&A Section */}
        {activeId && (
          <div className="qa-box glass-card">
            <h3>🤖 Ask Questions (Voice + Text)</h3>
            <div className="qa-row">
              <input
                className="question-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && askQuestion()}
                placeholder="Ask anything about this document..."
              />
              <button className="btn primary" onClick={askQuestion}>
                💬 Ask
              </button>
              <button className="btn mic" title="Ask by voice" onClick={askByVoice}>
                🎤
              </button>
              <button className="btn voiceqna" title="Voice Q&A" onClick={askVoiceQuestion}>
                🎧
              </button>
            </div>

            {answer && (
              <div className="answer">
                <strong>Answer:</strong>
                <p>{answer}</p>

                {audioUrl && (
                  <div className="audio-player">
                    <audio controls src={audioUrl} autoPlay />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Analytics Dashboard */}
        {showAnalytics && analytics && (
          <div className="glass-card analytics-card">
            <div className="card-head">
              <h3>📊 Analytics Dashboard</h3>
              <button 
                className="chip-btn" 
                onClick={() => setShowAnalytics(false)}
              >
                ✕ Close
              </button>
            </div>

            {/* Word Frequency Chart */}
            {analytics.wordFrequencies?.length > 0 && (
              <div className="chart-container">
                <h4>Top Words</h4>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.wordFrequencies.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="word" stroke="#999" />
                    <YAxis stroke="#999" />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#1a1a1a', 
                        border: '1px solid #333' 
                      }} 
                    />
                    <Bar dataKey="count" fill="#fff" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Sentiment Chart */}
            {analytics.sentimentBySection?.length > 0 && (
              <div className="chart-container">
                <h4>Sentiment Analysis</h4>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={analytics.sentimentBySection}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="section" stroke="#999" />
                    <YAxis stroke="#999" />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#1a1a1a', 
                        border: '1px solid #333' 
                      }} 
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="positive" 
                      stroke="#4ade80" 
                      strokeWidth={2} 
                    />
                    <Line 
                      type="monotone" 
                      dataKey="negative" 
                      stroke="#f87171" 
                      strokeWidth={2} 
                    />
                    <Line 
                      type="monotone" 
                      dataKey="neutral" 
                      stroke="#94a3b8" 
                      strokeWidth={2} 
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Readability Metrics */}
            {analytics.readability && (
              <div className="readability-box">
                <h4>Readability Metrics</h4>
                <div className="metric-grid">
                  <div className="metric">
                    <span className="metric-label">Flesch Score:</span>
                    <span className="metric-value">{analytics.readability.flesch}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Grade Level:</span>
                    <span className="metric-value">{analytics.readability.grade}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ===== Compare Modal ===== */}
      {showCompare && (
        <div className="modal-backdrop" onClick={() => setShowCompare(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>🆚 Compare PDFs</h3>
            
            <div className="file-inputs">
              <div className="file-input-group">
                <label>Document A:</label>
                <input 
                  type="file" 
                  accept=".pdf" 
                  onChange={(e) => setFile1(e.target.files[0])} 
                />
                {file1 && <span className="filename">📄 {file1.name}</span>}
              </div>
              
              <div className="file-input-group">
                <label>Document B:</label>
                <input 
                  type="file" 
                  accept=".pdf" 
                  onChange={(e) => setFile2(e.target.files[0])} 
                />
                {file2 && <span className="filename">📄 {file2.name}</span>}
              </div>
            </div>
            
            <div className="buttons">
              <button className="btn primary" onClick={comparePDFs}>
                Compare
              </button>
              <button 
                className="btn secondary" 
                onClick={() => setShowCompare(false)}
              >
                Close
              </button>
            </div>
            
            {compareResult && (
              <div className="compare-result">
                <h4>Comparison Results:</h4>
                <pre>{compareResult}</pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
