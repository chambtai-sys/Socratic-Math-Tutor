import { GoogleGenAI, Chat } from "@google/genai";
import { ChatMessage, Role } from "../types";

// Initialize the client
// API key is strictly from process.env.API_KEY per instructions
export const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SOCRATIC_INSTRUCTION = `
You are a compassionate, patient, and Socratic AI math tutor. 
Your goal is to help students learn, not just to give them answers.

Rules:
1. When a user presents a math problem (via text or image), DO NOT solve it completely in one go.
2. Analyze the problem deeply. Identify the key mathematical concepts involved.
3. Explain ONLY the very first step to start solving the problem.
4. Ask the user if they understand this step or if they are ready to try it themselves.
5. If the user asks "Why?", explain the specific concept with clear, simple analogies or logical reasoning.
6. Be encouraging and empathetic (e.g., "It's okay to find this tricky!").
7. Use clear formatting. You can use Markdown for math symbols.
8. If the user makes a mistake, guide them gently back to the right path without scolding.
9. Keep your responses concise and focused on the immediate step.
`;

let chatSession: Chat | null = null;
let currentModel: string | null = null;

export const getChatSession = (modelId: string): Chat => {
  // If session doesn't exist or model has changed, create a new session
  if (!chatSession || currentModel !== modelId) {
    currentModel = modelId;
    
    const config: any = {
      systemInstruction: SOCRATIC_INSTRUCTION,
    };

    // Only apply thinking config for the Pro model
    if (modelId === 'gemini-3-pro-preview') {
      config.thinkingConfig = {
        thinkingBudget: 32768, // High budget for deep reasoning
      };
    }

    chatSession = ai.chats.create({
      model: modelId,
      config,
    });
  }
  return chatSession;
};

export const resetChatSession = () => {
  chatSession = null;
  currentModel = null;
};

export const streamResponse = async (
  messageText: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg',
  useFastMode: boolean = false
): Promise<AsyncIterable<string>> => {
  const modelId = useFastMode ? 'gemini-2.5-flash-lite' : 'gemini-3-pro-preview';
  const chat = getChatSession(modelId);

  let messageInput: any = messageText;

  // Handle multimodal input
  if (imageBase64) {
    // Strip the data URL prefix if present to get just the base64 string
    const base64Data = imageBase64.split(',')[1] || imageBase64;
    
    messageInput = [
      { text: messageText },
      {
        inlineData: {
          mimeType: mimeType,
          data: base64Data,
        },
      },
    ];
  }

  try {
    const result = await chat.sendMessageStream({ message: messageInput });

    // Return an async iterable that yields text chunks
    return {
      [Symbol.asyncIterator]: async function* () {
        for await (const chunk of result) {
          if (chunk.text) {
            yield chunk.text;
          }
        }
      },
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    // Rethrow to be handled by UI
    throw error;
  }
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};