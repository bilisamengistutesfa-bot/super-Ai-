import { Schema, model, type Document, type Types } from 'mongoose';

export interface IConversation {
  userId: string;
  title: string;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationDocument extends IConversation, Document {
  _id: Types.ObjectId;
}

const conversationSchema = new Schema<IConversation>(
  {
    userId: {
      type: String,
      required: [true, 'userId is required'],
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title cannot be empty'],
      maxlength: [120, 'title cannot exceed 120 characters'],
      default: 'New Conversation',
    },
    lastMessageAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Supports efficient per-user conversation history sorted by recent activity
conversationSchema.index({ userId: 1, lastMessageAt: -1 });

export const ConversationModel = model<IConversation>('Conversation', conversationSchema);
