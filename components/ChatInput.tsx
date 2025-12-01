import React, { useState, useRef, ChangeEvent, KeyboardEvent } from 'react';
import { Send, Image as ImageIcon, X } from 'lucide-react';

interface ChatInputProps {
  onSend: (text: string, image?: File) => void;
  isLoading: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({ onSend, isLoading }) => {
  const [text, setText] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSend = () => {
    if ((!text.trim() && !selectedImage) || isLoading) return;
    onSend(text, selectedImage || undefined);
    setText('');
    clearImage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pb-6 pt-2">
      <div className="relative bg-white border border-gray-200 rounded-3xl shadow-lg focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-transparent transition-all overflow-hidden">
        
        {/* Image Preview Area */}
        {previewUrl && (
          <div className="px-4 pt-4 pb-0 flex items-start">
            <div className="relative group">
              <img 
                src={previewUrl} 
                alt="Selected" 
                className="h-20 w-20 object-cover rounded-xl border border-gray-200 shadow-sm"
              />
              <button
                onClick={clearImage}
                className="absolute -top-2 -right-2 bg-gray-800 text-white rounded-full p-1 shadow-md hover:bg-gray-700 transition-colors"
                aria-label="Remove image"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center px-2 py-2">
          {/* File Input Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`p-3 rounded-full hover:bg-gray-100 text-gray-500 hover:text-indigo-600 transition-colors ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            disabled={isLoading}
            title="Upload an image"
          >
            <ImageIcon size={22} />
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept="image/*"
              className="hidden"
            />
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={selectedImage ? "Add a question about this image..." : "Ask a math question..."}
            className="flex-1 px-3 py-3 text-gray-700 bg-transparent outline-none placeholder:text-gray-400 font-sans"
            disabled={isLoading}
            autoComplete="off"
          />

          {/* Send Button */}
          <button
            onClick={handleSend}
            disabled={(!text.trim() && !selectedImage) || isLoading}
            className={`p-3 rounded-full flex items-center justify-center transition-all duration-200 ${
              (!text.trim() && !selectedImage) || isLoading
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md transform hover:scale-105'
            }`}
          >
            <Send size={20} className={isLoading ? 'opacity-0' : 'ml-0.5'} />
            {isLoading && (
               <div className="absolute inset-0 flex items-center justify-center">
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
               </div>
            )}
          </button>
        </div>
      </div>
      <div className="text-center mt-2">
        <p className="text-xs text-gray-400">
          Powered by Gemini 3.0 Pro &bull; Focusing on reasoning and understanding
        </p>
      </div>
    </div>
  );
};