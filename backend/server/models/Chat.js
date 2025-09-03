// server/models/Chat.js
import mongoose from "mongoose";

const chatSchema = new mongoose.Schema({
  name: { type: String, required: true },        // chat name
  messages: { type: Array, default: [] },        // array of messages
  createdAt: { type: Date, default: Date.now },  // timestamp
});

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
