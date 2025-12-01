import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, Role } from './types';
import { ChatInput } from './components/ChatInput';
import { MessageBubble } from './components/MessageBubble';
import { streamResponse, fileToBase64 } from './services/geminiService';
import { GraduationCap, Eraser, Mic, Zap, Info } from 'lucide-react';
import { LiveVoiceMode } from './components/LiveVoiceMode';

const INITIAL_MESSAGE: ChatMessage = {
  id: 'intro',
  role: Role.MODEL,
  text: "Hello! I'm your Socratic Math Tutor. \n\nI'm here to help you understand math concepts deeply. Upload a photo of a problem or type a question, and we'll work through it step-by-step together. I won't just give you the answer—I'll help you find it! \n\nWhat are we learning today?",
};

function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isFastMode, setIsFastMode] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleReset = () => {
    if (window.confirm("Start a new session? This will clear the current conversation.")) {
      setMessages([INITIAL_MESSAGE]);
      window.location.reload(); 
    }
  };

  const handleSendMessage = async (text: string, image?: File) => {
    setIsLoading(true);
    const messageId = Date.now().toString();
    
    // 1. Add User Message to State
    let userMessage: ChatMessage = {
      id: messageId,
      role: Role.USER,
      text: text,
    };

    let base64Image: string | undefined;

    if (image) {
      try {
        base64Image = await fileToBase64(image);
        userMessage.imageUrl = base64Image;
      } catch (err) {
        console.error("Failed to process image", err);
        setIsLoading(false);
        return;
      }
    }

    setMessages(prev => [...prev, userMessage]);

    // 2. Create Placeholder for AI Response (Thinking state)
    const botMessageId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: botMessageId,
      role: Role.MODEL,
      text: "",
      isThinking: true
    }]);

    try {
      // 3. Stream Response
      const responseStream = await streamResponse(text, base64Image, image?.type, isFastMode);
      
      let fullText = "";
      
      for await (const chunk of responseStream) {
        fullText += chunk;
        setMessages(prev => prev.map(msg => {
          if (msg.id === botMessageId) {
            return { ...msg, text: fullText, isThinking: false };
          }
          return msg;
        }));
      }

    } catch (error) {
      console.error("Error getting response:", error);
      setMessages(prev => prev.map(msg => {
        if (msg.id === botMessageId) {
          return { 
            ...msg, 
            text: "I'm sorry, I encountered an error. Please try again.", 
            isThinking: false 
          };
        }
        return msg;
      }));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-gray-900 font-sans">
      {/* Live Voice Mode Overlay */}
      {isLiveMode && <LiveVoiceMode onClose={() => setIsLiveMode(false)} />}

      {/* Header */}
      <header className="flex-none bg-white border-b border-gray-200 shadow-sm px-6 py-4 z-10 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-teal-600 p-2 rounded-lg text-white">
            <GraduationCap size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">Socratic Math Tutor</h1>
            <p className="text-xs text-gray-500 font-medium">Step-by-step guidance & deep reasoning</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Fast Mode Toggle */}
          <div className="flex items-center bg-gray-100 rounded-full p-1 border border-gray-200" title="Toggle between Deep Reasoning and Fast Mode">
            <button
              onClick={() => setIsFastMode(false)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                !isFastMode 
                  ? 'bg-white text-teal-700 shadow-sm border border-gray-100' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <span>Deep</span>
            </button>
            <button
              onClick={() => setIsFastMode(true)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                isFastMode 
                  ? 'bg-amber-100 text-amber-700 shadow-sm border border-amber-200' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Zap size={12} className={isFastMode ? "fill-amber-700" : ""} />
              <span>Fast</span>
            </button>
          </div>
          
          <div className="relative group cursor-help">
             <Info size={18} className="text-gray-400 hover:text-gray-600 transition-colors" />
             <div className="absolute right-0 top-full mt-2 w-64 bg-gray-800 text-white text-xs rounded-lg p-3 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                <p className="mb-2"><span className="font-bold text-amber-400">Fast Mode:</span> Uses Gemini 2.5 Flash Lite for rapid responses. Best for quick questions.</p>
                <p><span className="font-bold text-teal-400">Deep Mode:</span> Uses Gemini 3.0 Pro for complex reasoning. Best for learning new concepts.</p>
             </div>
          </div>

          <div className="h-6 w-px bg-gray-200 mx-1"></div>

          <button
            onClick={() => setIsLiveMode(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-full font-medium text-sm transition-colors border border-indigo-200"
          >
            <Mic size={18} />
            <span className="hidden md:inline">Voice Chat</span>
          </button>
          
          <button 
            onClick={handleReset}
            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
            title="Reset Session"
          >
            <Eraser size={20} />
          </button>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto px-4 py-6 scrollbar-hide">
        <div className="max-w-4xl mx-auto flex flex-col justify-end min-h-full">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="flex-none bg-gradient-to-t from-slate-50 via-slate-50 to-transparent pt-4">
        <ChatInput onSend={handleSendMessage} isLoading={isLoading} />
      </footer>
    </div>
  );
}

export default App;