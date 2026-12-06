import { Schema, model, type Document, type Types } from 'mongoose';

export type MessageRole = 'user' | 'assistant';

export interface IMessage {
  conversationId: Types.ObjectId;
  userId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageDocument extends IMessage, Document {
  _id: Types.ObjectId;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'conversationId is required'],
      index: true,
    },
    userId: {
      type: String,
      required: [true, 'userId is required'],
      trim: true,
      index: true,
    },
    role: {
      type: String,
      enum: {
        values: ['user', 'assistant'],
        message: 'role must be either "user" or "assistant"',
      },
      required: [true, 'role is required'],
    },
    content: {
      type: String,
      required: [true, 'content is required'],
      trim: true,
      minlength: [1, 'content cannot be empty'],
      maxlength: [32000, 'content cannot exceed 32000 characters'],
    },
  },
  {
    timestamps: true,
  }
);

// Supports chronological loading of messages inside a conversation
messageSchema.index({ conversationId: 1, createdAt: 1 });

export const MessageModel = model<IMessage>('Message', messageSchema);
