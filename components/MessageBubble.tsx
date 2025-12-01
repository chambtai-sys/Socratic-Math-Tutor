import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage, Role } from '../types';
import { User, Bot, Loader2 } from 'lucide-react';

interface MessageBubbleProps {
  message: ChatMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === Role.USER;

  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[85%] md:max-w-[75%] ${isUser ? 'flex-row-reverse' : 'flex-row'} gap-3`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser ? 'bg-indigo-600 text-white' : 'bg-teal-600 text-white'
        }`}>
          {isUser ? <User size={18} /> : <Bot size={18} />}
        </div>

        {/* Bubble Content */}
        <div className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
          {/* User Name */}
          <span className="text-xs text-gray-400 font-medium">
            {isUser ? 'You' : 'Tutor AI'}
          </span>

          <div className={`px-4 py-3 rounded-2xl shadow-sm overflow-hidden text-sm md:text-base leading-relaxed ${
            isUser 
              ? 'bg-indigo-600 text-white rounded-tr-none' 
              : 'bg-white border border-gray-100 text-gray-800 rounded-tl-none'
          }`}>
            {message.imageUrl && (
              <div className="mb-3 rounded-lg overflow-hidden border border-white/20">
                <img 
                  src={message.imageUrl} 
                  alt="User upload" 
                  className="max-w-full max-h-64 object-cover" 
                />
              </div>
            )}
            
            {message.isThinking ? (
               <div className="flex items-center gap-2 text-teal-600 font-medium animate-pulse">
                 <Loader2 size={16} className="animate-spin" />
                 <span>Thinking deeply...</span>
               </div>
            ) : (
              <div className={`markdown-body ${isUser ? 'text-white' : 'text-gray-800'}`}>
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    // Style code blocks specifically
                    code({node, inline, className, children, ...props}: any) {
                      const match = /language-(\w+)/.exec(className || '')
                      return !inline ? (
                        <div className="bg-gray-900 text-gray-100 p-2 rounded my-2 overflow-x-auto text-xs md:text-sm font-mono">
                          <code className={className} {...props}>
                            {children}
                          </code>
                        </div>
                      ) : (
                        <code className={`${isUser ? 'bg-indigo-700' : 'bg-gray-100 text-red-500'} px-1 py-0.5 rounded font-mono text-sm`} {...props}>
                          {children}
                        </code>
                      )
                    },
                    // Style links
                    a: ({node, ...props}) => <a className="underline font-semibold hover:opacity-80" {...props} />,
                    // Style lists
                    ul: ({node, ...props}) => <ul className="list-disc pl-4 my-2 space-y-1" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal pl-4 my-2 space-y-1" {...props} />,
                    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />
                  }}
                >
                  {message.text}
                </ReactMarkdown>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};