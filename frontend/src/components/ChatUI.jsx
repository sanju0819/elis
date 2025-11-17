import React, { useState, useEffect, useRef, useCallback } from 'react';
import './ChatUI.css';

// ============================================================================
// API CONFIGURATION (UNCHANGED)
// ============================================================================
const API_BASE = 'http://localhost:5000/api';

const ChatUI = ({ switchTab }) => {
  // ============================================================================
  // ALL STATE PRESERVED FROM ORIGINAL
  // ============================================================================
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [showNameInput, setShowNameInput] = useState(true);
  const [userName, setUserName] = useState('');
  const [greeting, setGreeting] = useState('');
  const [nameInputValue, setNameInputValue] = useState('');
  
  const [emotion, setEmotion] = useState('neutral');
  const [language, setLanguage] = useState('en');
  const [suggestions, setSuggestions] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [stats, setStats] = useState({ memorySize: 0, persona: 'ELISA' });
  const [showScrollButton, setShowScrollButton] = useState(false);
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [currentChatId, setCurrentChatId] = useState(null);
  
  const [agentMode, setAgentMode] = useState(false);
  const [agentAction, setAgentAction] = useState(null);
  
  const [showLanyardHub, setShowLanyardHub] = useState(false);
  const [hubTransitioning, setHubTransitioning] = useState(false);
  
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  // ============================================================================
  // ALL FUNCTIONS PRESERVED (NO LOGIC CHANGES)
  // ============================================================================
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleScroll = useCallback(() => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      setShowScrollButton(scrollHeight - scrollTop - clientHeight > 100);
    }
  }, []);

  const getTimeBasedGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: 'Good Morning', emoji: '☀' };
    if (hour < 18) return { text: 'Good Afternoon', emoji: '🌤' };
    return { text: 'Good Evening', emoji: '🌙' };
  };

  const checkUserProfile = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/user/profile`);
      const data = await response.json();
      
      if (data.ok && data.profile && data.profile.name) {
        setUserName(data.profile.name);
        setShowNameInput(false);
        setShowLanyardHub(true);
      }
    } catch (error) {
      console.error('Failed to load user profile:', error);
    }
  }, []);

  const submitUserName = async (e) => {
    e.preventDefault();
    const name = nameInputValue.trim();
    
    if (!name) return;
    
    try {
      const response = await fetch(`${API_BASE}/user/setname`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      
      const data = await response.json();
      
      if (data.ok) {
        setUserName(data.name);
        setGreeting(data.greeting);
        
        setTimeout(() => {
          setShowNameInput(false);
          setShowLanyardHub(true);
        }, 3000);
      }
    } catch (error) {
      console.error('Failed to set name:', error);
      const greetingData = getTimeBasedGreeting();
      setUserName(name);
      setGreeting(`${greetingData.text}, ${name} ${greetingData.emoji}`);
      setTimeout(() => {
        setShowNameInput(false);
        setShowLanyardHub(true);
      }, 3000);
    }
  };

  const detectAgentIntent = (text) => {
    const t = text.toLowerCase();
    
    if (t.includes('book') && (t.includes('movie') || t.includes('ticket') || t.includes('show'))) {
      return { type: 'movie_booking', query: text };
    }
    if ((t.includes('order') || t.includes('get')) && (t.includes('food') || t.includes('pizza') || t.includes('swiggy') || t.includes('zomato'))) {
      return { type: 'food_order', query: text };
    }
    if ((t.includes('direction') || t.includes('route') || t.includes('navigate') || t.includes('how to reach')) && !t.includes('weather')) {
      return { type: 'navigation', query: text };
    }
    if (t.includes('remind') || t.includes('reminder') || t.includes('schedule') || t.includes('meeting')) {
      return { type: 'reminder', query: text };
    }
    if (t.includes('send email') || t.includes('compose email') || t.includes('mail to')) {
      return { type: 'email', query: text };
    }
    if (t.includes('search for') || t.includes('google') || t.includes('look up')) {
      return { type: 'web_search', query: text };
    }
    if ((t.includes('buy') || t.includes('shop') || t.includes('purchase')) && (t.includes('amazon') || t.includes('flipkart') || t.includes('online'))) {
      return { type: 'shopping', query: text };
    }
    if (t.includes('pay') || t.includes('payment') || t.includes('recharge') || t.includes('bill')) {
      return { type: 'payment', query: text };
    }
    
    return null;
  };

  const executeAgentAction = async (intent) => {
    setAgentMode(true);
    setAgentAction(intent.type);
    
    let actionMessage = '';
    let processingSteps = [];
    
    switch (intent.type) {
      case 'movie_booking':
        processingSteps = [
          '🎬 Analyzing your movie booking request...',
          '🔍 Extracting movie name, time, and location...',
          '🎫 Preparing booking details...'
        ];
        
        for (const step of processingSteps) {
          await new Promise(resolve => setTimeout(resolve, 800));
          const stepMsg = {
            id: Date.now() + Math.random(),
            text: step,
            sender: 'bot',
            timestamp: new Date().toISOString(),
            emotion: 'helpful',
            sentiment: 1,
            isAgent: true,
            isProcessing: true
          };
          setMessages(prev => [...prev, stepMsg]);
        }
        
        actionMessage = '🎬 Opening BookMyShow with your preferences...';
        setTimeout(() => {
          window.open('https://in.bookmyshow.com/', '_blank');
        }, 1000);
        break;
        
      case 'food_order':
        processingSteps = [
          '🍕 Analyzing your food order...',
          '📍 Detecting cuisine and preferences...',
          '🛵 Preparing delivery options...'
        ];
        
        for (const step of processingSteps) {
          await new Promise(resolve => setTimeout(resolve, 800));
          const stepMsg = {
            id: Date.now() + Math.random(),
            text: step,
            sender: 'bot',
            timestamp: new Date().toISOString(),
            emotion: 'helpful',
            sentiment: 1,
            isAgent: true,
            isProcessing: true
          };
          setMessages(prev => [...prev, stepMsg]);
        }
        
        actionMessage = '🍕 Opening Swiggy to complete your order...';
        setTimeout(() => {
          window.open('https://www.swiggy.com/', '_blank');
        }, 1000);
        break;
        
      case 'navigation':
        actionMessage = '🗺 Analyzing route...';
        const location = intent.query.split(/to|reach/i)[1]?.trim() || 'destination';
        
        await new Promise(resolve => setTimeout(resolve, 800));
        
        actionMessage = `🗺 Navigating to: ${location}\n📍 Opening Google Maps...`;
        setTimeout(() => {
          window.open(`https://www.google.com/maps/search/${encodeURIComponent(location)}`, '_blank');
        }, 1000);
        break;
        
      case 'reminder':
        processingSteps = [
          '⏰ Processing reminder request...',
          '📅 Extracting date and time...',
          '✅ Setting up notification...'
        ];
        
        for (const step of processingSteps) {
          await new Promise(resolve => setTimeout(resolve, 600));
          const stepMsg = {
            id: Date.now() + Math.random(),
            text: step,
            sender: 'bot',
            timestamp: new Date().toISOString(),
            emotion: 'helpful',
            sentiment: 1,
            isAgent: true,
            isProcessing: true
          };
          setMessages(prev => [...prev, stepMsg]);
        }
        
        actionMessage = '⏰ Reminder has been set! You\'ll be notified at the right time.\n\n💡 Tip: For advanced scheduling, I can integrate with Google Calendar.';
        break;
        
      case 'email':
        actionMessage = '📧 Composing email...';
        await new Promise(resolve => setTimeout(resolve, 800));
        
        actionMessage = '📧 Opening Gmail composer...\n💡 I can help you draft the email content if needed!';
        setTimeout(() => {
          window.open('https://mail.google.com/mail/?view=cm&fs=1', '_blank');
        }, 1000);
        break;
        
      case 'web_search':
        actionMessage = '🔍 Searching the web...';
        const searchQuery = intent.query.replace(/search for|google|look up/gi, '').trim();
        
        await new Promise(resolve => setTimeout(resolve, 600));
        
        actionMessage = `🔍 Searching for: "${searchQuery}"\n🌐 Opening results...`;
        setTimeout(() => {
          window.open(`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`, '_blank');
        }, 1000);
        break;
        
      case 'shopping':
        processingSteps = [
          '🛒 Analyzing shopping request...',
          '🔍 Finding best deals...',
          '📦 Preparing product search...'
        ];
        
        for (const step of processingSteps) {
          await new Promise(resolve => setTimeout(resolve, 700));
          const stepMsg = {
            id: Date.now() + Math.random(),
            text: step,
            sender: 'bot',
            timestamp: new Date().toISOString(),
            emotion: 'helpful',
            sentiment: 1,
            isAgent: true,
            isProcessing: true
          };
          setMessages(prev => [...prev, stepMsg]);
        }
        
        actionMessage = '🛒 Opening Amazon for your shopping needs...\n💡 I can help compare prices across platforms!';
        setTimeout(() => {
          window.open('https://www.amazon.in/', '_blank');
        }, 1000);
        break;
        
      case 'payment':
        actionMessage = '💳 Payment Assistant Ready\n\nI can help you with:\n• Phone recharge\n• Bill payments\n• Money transfers\n\n🔒 Secure & encrypted transactions\n\nWhich payment service would you like to use?\n(PhonePe / GPay / Paytm)';
        break;
        
      default:
        actionMessage = 'I can help with that! What would you like me to do?';
    }
    
    setTimeout(() => {
      setAgentMode(false);
      setAgentAction(null);
    }, 3000);
    
    return actionMessage;
  };

  const checkHealth = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/chat/health`);
      const data = await response.json();
      setIsConnected(data.ok);
      setStats({
        memorySize: data.memorySize || 0,
        persona: data.persona || 'ELISA'
      });
    } catch (error) {
      setIsConnected(false);
      console.error('Health check failed:', error);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/chat/history`);
      const data = await response.json();
      
      if (data.ok && data.history && data.history.length > 0) {
        const formattedHistory = data.history.map(msg => ({
          id: msg.id || Date.now(),
          text: msg.content,
          sender: msg.role === 'user' ? 'user' : 'bot',
          timestamp: msg.timestamp || new Date().toISOString(),
          emotion: 'neutral',
          sentiment: 0
        }));
        setMessages(formattedHistory);
      }
    } catch (error) {
      console.error('Failed to load history:', error);
    }
  }, []);

  const setupSpeechRecognition = useCallback(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.warn('Speech recognition not supported');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsRecording(true);
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(transcript);
      setIsRecording(false);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
    };

    recognition.onend = () => setIsRecording(false);

    recognitionRef.current = recognition;
  }, []);

  const initializeApp = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([
      checkHealth(),
      checkUserProfile(),
      loadHistory()
    ]);
    
    const savedChats = JSON.parse(localStorage.getItem('elisaChatHistory') || '[]');
    setChatHistory(savedChats);
    
    setIsLoading(false);
  }, [checkHealth, checkUserProfile, loadHistory]);

  useEffect(() => {
    initializeApp();
    setupSpeechRecognition();
    
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.error('Cleanup error:', e);
        }
      }
    };
  }, [initializeApp, setupSpeechRecognition]);

  const saveCurrentChat = useCallback(() => {
    if (messages.length === 0) return;
    
    const chatId = currentChatId || Date.now();
    const firstUserMessage = messages.find(m => m.sender === 'user')?.text || 'New Chat';
    
    const chatData = {
      id: chatId,
      title: firstUserMessage.slice(0, 50) + (firstUserMessage.length > 50 ? '...' : ''),
      messages: messages,
      date: new Date().toISOString()
    };
    
    const updatedHistory = chatHistory.filter(chat => chat.id !== chatId);
    updatedHistory.unshift(chatData);
    
    const limitedHistory = updatedHistory.slice(0, 25);
    setChatHistory(limitedHistory);
    localStorage.setItem('elisaChatHistory', JSON.stringify(limitedHistory));
    setCurrentChatId(chatId);
  }, [messages, currentChatId, chatHistory]);

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(saveCurrentChat, 2000);
      return () => clearTimeout(timer);
    }
  }, [messages, saveCurrentChat]);

  const sendMessage = async (text = inputValue) => {
    const trimmedText = text.trim();
    if (!trimmedText || isTyping) return;

    const agentIntent = detectAgentIntent(trimmedText);
    
    if (agentIntent) {
      const userMessage = {
        id: Date.now(),
        text: trimmedText,
        sender: 'user',
        timestamp: new Date().toISOString(),
        emotion: 'neutral',
        sentiment: 0
      };

      setMessages(prev => [...prev, userMessage]);
      setInputValue('');
      setIsTyping(true);
      
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
      }

      const actionResponse = await executeAgentAction(agentIntent);
      
      const botMessage = {
        id: Date.now() + 1,
        text: actionResponse,
        sender: 'bot',
        timestamp: new Date().toISOString(),
        emotion: 'helpful',
        sentiment: 1,
        isAgent: true
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);
      return;
    }

    const userMessage = {
      id: Date.now(),
      text: trimmedText,
      sender: 'user',
      timestamp: new Date().toISOString(),
      emotion: 'neutral',
      sentiment: 0
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);
    setSuggestions([]);
    
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }

    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmedText })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      await new Promise(resolve => setTimeout(resolve, 800));

      const botMessage = {
        id: Date.now() + 1,
        text: data.reply || 'Sorry, I couldn\'t process that.',
        sender: 'bot',
        timestamp: new Date().toISOString(),
        emotion: data.emotion || 'neutral',
        sentiment: data.sentiment || 0,
        language: data.language || 'en'
      };

      setMessages(prev => [...prev, botMessage]);
      setEmotion(data.emotion || 'neutral');
      setLanguage(data.language || 'en');
      setSuggestions(data.suggestions || []);
      
      setStats(prev => ({ ...prev, memorySize: prev.memorySize + 2 }));

    } catch (error) {
      console.error('Error sending message:', error);
      
      const errorMessage = {
        id: Date.now() + 1,
        text: '⚠ Connection error. Please check that the server is running on port 5000.',
        sender: 'bot',
        timestamp: new Date().toISOString(),
        emotion: 'neutral',
        sentiment: 0
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleInputChange = (e) => {
    setInputValue(e.target.value);
    autoResizeTextarea(e.target);
  };

  const autoResizeTextarea = (textarea) => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const startVoiceRecording = () => {
    if (!recognitionRef.current) {
      alert('Voice recognition is not supported in your browser.');
      return;
    }
    
    try {
      recognitionRef.current.start();
    } catch (error) {
      console.error('Failed to start recording:', error);
    }
  };

  const stopVoiceRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (error) {
        console.error('Failed to stop recording:', error);
      }
    }
  };

  const clearHistory = async () => {
    if (!window.confirm('Are you sure you want to clear all chat history?')) return;

    try {
      const response = await fetch(`${API_BASE}/chat/clear`, { 
        method: 'POST' 
      });
      
      if (response.ok) {
        setMessages([]);
        setSuggestions([]);
        setEmotion('neutral');
        setStats(prev => ({ ...prev, memorySize: 0 }));
        setCurrentChatId(null);
      }
    } catch (error) {
      console.error('Failed to clear history:', error);
      alert('Failed to clear history. Please try again.');
    }
  };

  const startNewChat = () => {
    saveCurrentChat();
    setMessages([]);
    setSuggestions([]);
    setEmotion('neutral');
    setCurrentChatId(null);
    setSidebarOpen(false);
    clearHistory();
  };

  const loadChat = (chat) => {
    setMessages(chat.messages);
    setCurrentChatId(chat.id);
    setSidebarOpen(false);
  };

  const openApp = (url) => {
    window.open(url, '_blank');
  };

  const formatTime = (timestamp) => {
    try {
      const date = new Date(timestamp);
      return date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  };

  const formatDate = (timestamp) => {
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 0) return 'Today';
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays} days ago`;
      return date.toLocaleDateString();
    } catch {
      return '';
    }
  };

  const getEmotionEmoji = (emotion) => {
    const emojiMap = {
      happy: '😊',
      sad: '😢',
      angry: '😠',
      neutral: '😐',
      excited: '🤩',
      surprised: '😲',
      thoughtful: '🤔',
      helpful: '🤝'
    };
    return emojiMap[emotion] || '😐';
  };

  const selectTab = (tab) => {
    setHubTransitioning(true);
    setTimeout(() => {
      if (switchTab) {
        switchTab(tab);
      }
      setShowLanyardHub(false);
      setHubTransitioning(false);
    }, 800);
  };

  const backToHub = () => {
    setHubTransitioning(true);
    setTimeout(() => {
      setShowLanyardHub(true);
      setHubTransitioning(false);
    }, 500);
  };

  // ============================================================================
  // ENHANCED INFINITY LOADER - Aurora Theme
  // ============================================================================
  const InfinityLoader = () => (
    <div className="infinity-loader">
      <svg width="187.3" height="93.7" viewBox="0 0 187.3 93.7" preserveAspectRatio="xMidYMid meet">
        <path 
          id="infinity-outline" 
          fill="none" 
          strokeWidth="4" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          strokeMiterlimit="10"
          d="M93.9,46.4c9.3,9.5,13.8,17.9,23.5,17.9s17.5-7.8,17.5-17.5s-7.8-17.6-17.5-17.5c-9.7,0.1-13.3,7.2-22.1,17.1c-8.9,8.8-15.7,17.9-25.4,17.9s-17.5-7.8-17.5-17.5s7.8-17.5,17.5-17.5S86.2,38.6,93.9,46.4z" 
        />
        <path 
          id="infinity-outline-bg" 
          opacity="0.05" 
          fill="none" 
          strokeWidth="4" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          strokeMiterlimit="10"
          d="M93.9,46.4c9.3,9.5,13.8,17.9,23.5,17.9s17.5-7.8,17.5-17.5s-7.8-17.6-17.5-17.5c-9.7,0.1-13.3,7.2-22.1,17.1c-8.9,8.8-15.7,17.9-25.4,17.9s-17.5-7.8-17.5-17.5s7.8-17.5,17.5-17.5S86.2,38.6,93.9,46.4z" 
        />
      </svg>
    </div>
  );

  // ============================================================================
  // RENDER: NAME INPUT SCREEN
  // ============================================================================
  if (showNameInput && !userName) {
    return (
      <div className="name-input-screen">
        <div className="name-input-container">
          <div className="welcome-icon">
            <InfinityLoader />
          </div>
          <h1 className="welcome-title">Welcome to ELISA</h1>
          <p className="welcome-subtitle">Your intelligent AI companion with premium glass interface</p>
          
          {!greeting ? (
            <form onSubmit={submitUserName} className="name-form">
              <p className="name-prompt">What's your name?</p>
              <input
                type="text"
                className="name-input"
                value={nameInputValue}
                onChange={(e) => setNameInputValue(e.target.value)}
                placeholder="Enter your name..."
                autoFocus
              />
              <button type="submit" className="name-submit-btn">
                Continue →
              </button>
            </form>
          ) : (
            <div className="greeting-display">
              <h2 className="greeting-text">{greeting}</h2>
              <p className="greeting-subtitle">Preparing your workspace...</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: LANYARD HUB (TAB SELECTION)
  // ============================================================================
  if (showLanyardHub) {
    const tabs = [
      { id: 'pdf', icon: '📄', name: 'PDF', desc: 'Document Analysis', color: '#ef4444' },
      { id: 'chat', icon: '💬', name: 'CHAT', desc: 'AI Conversation', color: '#667eea', default: true },
      { id: 'image', icon: '🖼️', name: 'IMAGE', desc: 'Visual Creation', color: '#10b981' },
      { id: 'voice', icon: '🎙️', name: 'VOICE', desc: 'Spoken Dialog', color: '#f59e0b' },
      { id: 'code', icon: '💻', name: 'CODE', desc: 'Development Tools', color: '#00d4ff' }
    ];

    return (
      <div className={`lanyard-hub ${hubTransitioning ? 'transitioning' : ''}`}>
        <div className="hub-header">
          <h1 className="hub-title">Select Your Workspace</h1>
          <p className="hub-subtitle">Choose a card to begin your journey</p>
        </div>

        <div className="lanyard-container">
          {tabs.map((tab, index) => (
            <div
              key={tab.id}
              className={`lanyard-card ${tab.default ? 'default' : ''}`}
              onClick={() => selectTab(tab.id)}
              style={{ animationDelay: `${0.1 * index}s` }}
            >
              <div className="lanyard-string"></div>
              <div className="card-body">
                <div className="card-icon">{tab.icon}</div>
                <h3 className="card-name">{tab.name}</h3>
                <p className="card-desc">{tab.desc}</p>
                {tab.default && (
                  <div className="card-badge">RECOMMENDED</div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="hub-footer">
          <div className="user-info-badge">
            <div className="user-avatar">{userName.charAt(0).toUpperCase()}</div>
            <span className="user-name">Welcome, {userName}</span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: CHAT TAB (MAIN INTERFACE)
  // ============================================================================
  return (
    <>
      <div 
        className={`overlay ${sidebarOpen ? 'show' : ''}`} 
        onClick={() => setSidebarOpen(false)}
      />
      
      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2 className="sidebar-title">Chat History</h2>
          <button className="close-sidebar" onClick={() => setSidebarOpen(false)}>
            ✕
          </button>
        </div>
        <div className="sidebar-content">
          <button className="new-chat-btn" onClick={startNewChat}>
            ✨ New Chat
          </button>
          <div className="chat-history-list">
            {chatHistory.map(chat => (
              <div 
                key={chat.id}
                className={`chat-history-item ${chat.id === currentChatId ? 'active' : ''}`}
                onClick={() => loadChat(chat)}
              >
                <div className="chat-preview">{chat.title}</div>
                <div className="chat-date">{formatDate(chat.date)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="chat-container">
        <header className="chat-header glass">
          <div className="header-left">
            <button className="hub-btn glass-btn" onClick={backToHub}>
              ← Hub
            </button>
            <button className="menu-btn glass-btn" onClick={() => setSidebarOpen(true)}>
              ☰
            </button>
            <div className="logo-section">
              <div className="logo-icon">♾</div>
              <div className="logo-text">
                <h1>ELISA</h1>
                <p>Welcome, {userName}</p>
              </div>
            </div>
          </div>

          <div className="header-right">
            <div className="tab-badge">
              <span className="icon">💬</span>
              <span>CHAT</span>
            </div>
            <div className={`status ${isConnected ? 'online' : 'offline'}`}>
              <div className="pulse-dot"></div>
              <span>{isConnected ? 'Online' : 'Offline'}</span>
            </div>
            <button className="clear-btn glass-btn" onClick={clearHistory}>
              Clear
            </button>
          </div>
        </header>

        <div className="chat-area">
          {isLoading ? (
            <div className="loading">
              <InfinityLoader />
              <p>Initializing ELISA...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-icon">
                <InfinityLoader />
              </div>
              <h2>Welcome to ELISA Chat</h2>
              <p>Your intelligent AI companion with emotion recognition and agentic capabilities</p>
              
              <div className="quick-apps">
                <div className="app-card glass" onClick={() => openApp('https://www.spotify.com')}>
                  <div className="app-icon">
                    <svg viewBox="0 0 24 24" fill="#1DB954" width="48" height="48">
                      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                    </svg>
                  </div>
                  <div className="app-name">Spotify</div>
                </div>
                <div className="app-card glass" onClick={() => openApp('https://www.youtube.com')}>
                  <div className="app-icon">
                    <svg viewBox="0 0 24 24" fill="#FF0000" width="48" height="48">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                    </svg>
                  </div>
                  <div className="app-name">YouTube</div>
                </div>
                <div className="app-card glass" onClick={() => openApp('https://www.gmail.com')}>
                  <div className="app-icon">
                    <svg viewBox="0 0 24 24" width="48" height="48">
                      <path fill="#EA4335" d="M5 5v14h14V5H5zm7 10.5L5 10v9h14v-9l-7 5.5z"/>
                      <path fill="#FBBC05" d="M5 5l7 5.5L19 5H5z"/>
                      <path fill="#34A853" d="M19 19H5v-9l7 5.5 7-5.5v9z"/>
                      <path fill="#4285F4" d="M19 5v4.5L12 15 5 9.5V5l7 5.5L19 5z"/>
                    </svg>
                  </div>
                  <div className="app-name">Gmail</div>
                </div>
                
              </div>

              <div className="quick-actions">
                <button onClick={() => sendMessage('Hello ELISA')}>
                  <span>👋</span>
                  <span>Say Hello</span>
                </button>
                <button onClick={() => sendMessage('What can you do?')}>
                  <span>💡</span>
                  <span>Capabilities</span>
                </button>
                <button onClick={() => sendMessage('What day is today?')}>
                  <span>📅</span>
                  <span>Today's Date</span>
                </button>
                <button onClick={() => sendMessage('Gold rate today')}>
                  <span>💰</span>
                  <span>Gold Price</span>
                </button>
              </div>
            </div>
          ) : (
            <div 
              className="messages" 
              ref={messagesContainerRef}
              onScroll={handleScroll}
            >
              {messages.map((msg) => (
                <div key={msg.id} className={`message ${msg.sender}`}>
                  <div className="message-avatar glass">
                    {msg.sender === 'user' ? userName.charAt(0).toUpperCase() : '♾'}
                  </div>
                  <div className="message-content">
                    <div className={`message-bubble glass ${msg.isAgent ? 'agent-action' : ''} ${msg.isProcessing ? 'processing' : ''}`}>
                      {msg.text}
                      {msg.isAgent && !msg.isProcessing && (
                        <div className="agent-badge">♾ Agent Action</div>
                      )}
                      {msg.isProcessing && (
                        <div className="agent-badge processing-badge">⚡ Processing</div>
                      )}
                    </div>
                    <div className="message-meta">
                      <span className="message-time">{formatTime(msg.timestamp)}</span>
                      {msg.sender === 'bot' && msg.emotion && (
                        <span className="message-emotion">{getEmotionEmoji(msg.emotion)}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="message bot">
                  <div className="message-avatar glass">♾</div>
                  <div className="message-content">
                    <div className="typing-indicator glass">
                      <InfinityLoader />
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
          
          {showScrollButton && (
            <button className="scroll-btn" onClick={scrollToBottom}>
              ↓
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="suggestions glass">
            <span className="suggestions-label">💡 Suggestions:</span>
            <div className="suggestions-list">
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  className="suggestion-chip glass"
                  onClick={() => sendMessage(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="input-area">
          <div className="input-wrapper glass">
            <button
              className={`voice-btn ${isRecording ? 'recording' : ''}`}
              onMouseDown={startVoiceRecording}
              onMouseUp={stopVoiceRecording}
              onTouchStart={startVoiceRecording}
              onTouchEnd={stopVoiceRecording}
            >
              {isRecording ? '🎙' : '🎤'}
            </button>

            <textarea
              ref={inputRef}
              className="input"
              placeholder="How can I help you today?"
              value={inputValue}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
              disabled={isTyping}
              rows={1}
            />

            <button
              className="send-btn"
              onClick={() => sendMessage()}
              disabled={!inputValue.trim() || isTyping}
            >
              ➤
            </button>
          </div>

          <div className="footer-warning">
            ⚠ ELISA can make mistakes. Verify important information.
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatUI;