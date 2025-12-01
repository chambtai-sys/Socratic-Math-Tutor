export enum Role {
  USER = 'user',
  MODEL = 'model',
}

export interface ChatMessage {
  id: string;
  role: Role;
  text: string;
  imageUrl?: string;
  isThinking?: boolean;
}

export interface SendMessageOptions {
  text: string;
  image?: File;
}