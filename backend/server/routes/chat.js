import express from "express";
import Chat from "../models/Chat.js";

const router = express.Router();

// ✅ Get all chats
router.get("/", async (req, res) => {
  try {
    const chats = await Chat.find().sort({ createdAt: -1 });
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch chats" });
  }
});

// ✅ Get a single chat by ID
router.get("/:id", async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch chat" });
  }
});

// ✅ Create a new chat
router.post("/", async (req, res) => {
  try {
    const { name, messages } = req.body;
    if (!name) return res.status(400).json({ error: "Chat name is required" });

    const newChat = new Chat({ name, messages });
    await newChat.save();

    res.status(201).json(newChat);
  } catch (err) {
    res.status(500).json({ error: "Failed to create chat" });
  }
});

// ✅ Update a chat by ID
router.put("/:id", async (req, res) => {
  try {
    const { name, messages } = req.body;
    const updatedChat = await Chat.findByIdAndUpdate(
      req.params.id,
      { name, messages },
      { new: true, runValidators: true }
    );

    if (!updatedChat) return res.status(404).json({ error: "Chat not found" });

    res.json(updatedChat);
  } catch (err) {
    res.status(500).json({ error: "Failed to update chat" });
  }
});

// ✅ Delete a chat by ID
router.delete("/:id", async (req, res) => {
  try {
    const deletedChat = await Chat.findByIdAndDelete(req.params.id);
    if (!deletedChat) return res.status(404).json({ error: "Chat not found" });
    res.json({ message: "Chat deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete chat" });
  }
});

export default router;
