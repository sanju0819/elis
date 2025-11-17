import React, { useState, useRef, useEffect, useCallback } from "react";
import Threads from "./Threads";
import Orb from "./Orb";
import "./VoiceAssistant.css";

export default function VoiceAssistant() {
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState("Tap anywhere to talk with ELISA");
  const [transcript, setTranscript] = useState("");
  const [response, setResponse] = useState("");
  const [gender, setGender] = useState("female");
  const [detectedLanguage, setDetectedLanguage] = useState("english");

  const recognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const amplitudeRef = useRef(0.6);
  
  // ⚠️ CRITICAL FIX: Changed from http://localhost:5000 to http://localhost:5000/voice
  const API_BASE = "http://localhost:5000/voice";

  // Smooth amplitude control
  const targetAmplitudeRef = useRef(0.6);
  const smoothingIntervalRef = useRef(null);
  const amplitudeIntervalRef = useRef(null);

  // Audio context for faster playback
  const audioContextRef = useRef(null);
  const currentAudioRef = useRef(null);

  useEffect(() => {
    // Initialize Web Audio API
    try {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      console.log("✅ Web Audio API initialized");
    } catch (e) {
      console.warn("⚠️ Web Audio API not available, using fallback");
    }
  }, []);

  // 🎚️ Amplitude pulse system
  const stopAmplitudePulse = useCallback(() => {
    if (amplitudeIntervalRef.current) {
      clearInterval(amplitudeIntervalRef.current);
      amplitudeIntervalRef.current = null;
    }

    // Smooth decay to idle
    const decayInterval = setInterval(() => {
      if (targetAmplitudeRef.current > 0.6) {
        targetAmplitudeRef.current -= 0.04;
      } else {
        targetAmplitudeRef.current = 0.6;
        clearInterval(decayInterval);
      }
    }, 80);
  }, []);

  const startAmplitudePulse = useCallback(() => {
    stopAmplitudePulse();
    amplitudeIntervalRef.current = setInterval(() => {
      const variation = (Math.random() - 0.5) * 0.3;
      targetAmplitudeRef.current = Math.min(
        1.9,
        Math.max(0.9, targetAmplitudeRef.current + variation)
      );
    }, 140);
  }, [stopAmplitudePulse]);

  // 🛑 Stop listening
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("Recognition stop error:", e);
      }
    }
    setIsListening(false);
    if (!isSpeakingRef.current) {
      stopAmplitudePulse();
    }
  }, [stopAmplitudePulse]);

  // 🎧 Start listening
  const startListening = useCallback(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setStatus("❌ Speech Recognition not supported");
      console.error("Speech Recognition not available");
      return;
    }

    // Stop any existing recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("Cleanup error:", e);
      }
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      console.log("🎧 Speech recognition started");
      setIsListening(true);
      setStatus("🎧 Listening...");
      startAmplitudePulse();
    };

    recognition.onresult = async (event) => {
      const text = event.results[event.results.length - 1][0].transcript.trim();
      console.log("🗣️ User said:", text);
      
      if (!text) {
        console.warn("Empty transcript");
        return;
      }

      stopListening();
      setTranscript(text);
      setStatus("🧠 Processing...");

      try {
        console.log(`📡 Calling API: ${API_BASE}/chat`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        const res = await fetch(`${API_BASE}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errorText = await res.text();
          console.error(`❌ API error ${res.status}:`, errorText);
          throw new Error(`Server returned ${res.status}`);
        }

        const data = await res.json();
        console.log("✅ API response:", data);
        
        const reply = data.reply || "I'm here for you.";
        const language = data.language || "english";
        
        setResponse(reply);
        setDetectedLanguage(language);
        
        // Start speaking
        await speakElisa(reply, language);
        
      } catch (err) {
        console.error("❌ Chat error:", err);
        
        let errorMsg = "⚠️ Connection error";
        if (err.name === 'AbortError') {
          errorMsg = "⚠️ Request timeout";
        } else if (err.message.includes('404')) {
          errorMsg = "⚠️ Endpoint not found - Check server";
        }
        
        setResponse(errorMsg);
        setStatus("Tap to retry");
        stopAmplitudePulse();
      }
    };

    recognition.onerror = (event) => {
      console.error("🚨 Recognition error:", event.error);
      setIsListening(false);
      
      if (event.error === 'no-speech') {
        setStatus("No speech detected - tap again");
      } else if (event.error === 'audio-capture') {
        setStatus("❌ Microphone not available");
      } else if (event.error === 'not-allowed') {
        setStatus("❌ Microphone permission denied");
      } else {
        setStatus(`Error: ${event.error}`);
      }
      
      if (!isSpeakingRef.current) {
        stopAmplitudePulse();
      }
    };

    recognition.onend = () => {
      console.log("Recognition ended");
      setIsListening(false);
      if (!isSpeakingRef.current) {
        stopAmplitudePulse();
      }
    };

    try {
      recognition.start();
    } catch (e) {
      console.error("Recognition start error:", e);
      setStatus("❌ Failed to start");
    }
  }, [startAmplitudePulse, stopListening, stopAmplitudePulse, API_BASE]);

  // 🎙️ ELISA speaks with TTS
  const speakElisa = useCallback(async (text, language = "english") => {
    try {
      // Stop any currently playing audio
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }

      stopListening();
      isSpeakingRef.current = true;
      setStatus("💬 ELISA is speaking...");

      startAmplitudePulse();

      console.log(`🔊 Requesting TTS: ${language}/${gender}`);
      console.log(`📡 Calling: ${API_BASE}/tts`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(`${API_BASE}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, gender, language }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        console.log("✅ TTS received, playing audio...");
        const audioBlob = await res.blob();
        
        // Try Web Audio API first
        if (audioContextRef.current) {
          try {
            const arrayBuffer = await audioBlob.arrayBuffer();
            const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
            const source = audioContextRef.current.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContextRef.current.destination);
            
            source.onended = () => {
              console.log("🔇 Audio finished (Web Audio)");
              isSpeakingRef.current = false;
              setStatus("Tap anywhere to continue");
              setTimeout(() => startListening(), 600);
            };
            
            source.start(0);
            return;
          } catch (webAudioError) {
            console.warn("Web Audio failed, using HTML5:", webAudioError);
          }
        }
        
        // Fallback to HTML5 Audio
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        currentAudioRef.current = audio;

        audio.onended = () => {
          console.log("🔇 Audio finished (HTML5)");
          isSpeakingRef.current = false;
          URL.revokeObjectURL(audioUrl);
          setStatus("Tap anywhere to continue");
          setTimeout(() => startListening(), 600);
        };

        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          isSpeakingRef.current = false;
          setStatus("Audio failed");
          setTimeout(() => startListening(), 800);
        };

        await audio.play();
        
      } else {
        console.warn("TTS failed, using browser fallback");
        // Browser TTS fallback
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = language === "hindi" ? "hi-IN" : 
                     language === "tamil" ? "ta-IN" :
                     language === "kannada" ? "kn-IN" :
                     language === "telugu" ? "te-IN" :
                     language === "malayalam" ? "ml-IN" : "en-IN";
        utter.rate = 1.1;
        utter.pitch = gender === "female" ? 1.2 : 0.9;
        
        utter.onend = () => {
          console.log("🔇 Browser TTS finished");
          isSpeakingRef.current = false;
          setStatus("Tap anywhere to continue");
          setTimeout(() => startListening(), 600);
        };
        
        utter.onerror = () => {
          isSpeakingRef.current = false;
          setStatus("Speech failed");
          setTimeout(() => startListening(), 800);
        };
        
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      console.error("❌ Speech error:", err);
      isSpeakingRef.current = false;
      setStatus("Speech error");
      setTimeout(() => startListening(), 800);
    }
  }, [gender, startAmplitudePulse, startListening, stopListening, API_BASE]);

  // 🎚️ Amplitude smoothing
  useEffect(() => {
    smoothingIntervalRef.current = setInterval(() => {
      const diff = targetAmplitudeRef.current - amplitudeRef.current;
      amplitudeRef.current += diff * 0.12;
    }, 16);

    return () => {
      if (smoothingIntervalRef.current) {
        clearInterval(smoothingIntervalRef.current);
      }
    };
  }, []);

  // 🧹 Clear memory
  const clearMemory = useCallback(async () => {
    try {
      console.log(`📡 Calling: ${API_BASE}/clear`);
      const res = await fetch(`${API_BASE}/clear`, { method: "POST" });
      
      if (res.ok) {
        const data = await res.json();
        console.log("✅ Memory cleared:", data);
        setResponse("🧠 Memory cleared!");
        setTranscript("");
      } else {
        setResponse("⚠️ Failed to clear memory");
      }
    } catch (e) {
      console.error("Clear memory error:", e);
      setResponse("⚠️ Unable to clear memory");
    }
  }, [API_BASE]);

  // 🧩 Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAmplitudePulse();
      
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.warn("Cleanup error:", e);
        }
      }
      
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
      
      if (smoothingIntervalRef.current) {
        clearInterval(smoothingIntervalRef.current);
      }
      
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [stopAmplitudePulse]);

  // 🖱️ Tap to talk
  const handleTapAnywhere = useCallback(() => {
    if (isSpeakingRef.current) {
      console.log("🔇 Skipping - currently speaking");
      return;
    }
    
    if (isListening) {
      console.log("🛑 Stopping listening");
      stopListening();
    } else {
      console.log("🎤 Starting listening");
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return (
    <div className="va-container" onClick={handleTapAnywhere}>
      {/* Wave visualization */}
      <div className="wave-container">
        {gender === "female" ? (
          <Threads
            amplitudeRef={amplitudeRef}
            distance={0}
            enableMouseInteraction={false}
            color={[1, 1, 1]}
          />
        ) : (
          <Orb
            amplitudeRef={amplitudeRef}
            hoverIntensity={0.5}
            rotateOnHover={true}
            hue={0}
          />
        )}
      </div>

      {/* Interface */}
      <div className="va-center">
        <div className="va-top-controls">
          <button
            className="va-toggle-btn"
            onClick={(e) => {
              e.stopPropagation();
              const newGender = gender === "female" ? "male" : "female";
              setGender(newGender);
              console.log(`🔄 Switched to ${newGender} voice`);
            }}
          >
            {gender === "female" ? "👨 Male Voice" : "👩 Female Voice"}
          </button>

          <button
            className="va-clear-btn"
            onClick={(e) => {
              e.stopPropagation();
              clearMemory();
            }}
          >
            🧹 Clear
          </button>
        </div>

        <div className="va-status">
          {status}
          <div className="va-voice-indicator">
            {gender === "female" ? "👩" : "👨"} {
              detectedLanguage === "english" ? "English" : 
              detectedLanguage === "hindi" ? "हिंदी" :
              detectedLanguage === "tamil" ? "தமிழ்" :
              detectedLanguage === "kannada" ? "ಕನ್ನಡ" :
              detectedLanguage === "telugu" ? "తెలుగు" :
              detectedLanguage === "malayalam" ? "മലയാളം" : "English"
            } Voice
          </div>
        </div>

        {transcript && (
          <div className="va-bubble va-bubble-user">
            🗣️ {transcript}
          </div>
        )}
        
        {response && (
          <div className="va-bubble va-bubble-reply">
            💖 {response}
          </div>
        )}
      </div>
    </div>
  );
}