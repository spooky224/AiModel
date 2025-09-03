import express from "express";
import cors from "cors";
import "./db.js";
import chatRoutes from "./routes/chat.js";

const app = express();

// Enable CORS for all routes
app.use(cors());
app.use(express.json());

// Mount chat routes
app.use("/api/chats", chatRoutes);

const PORT = 5001;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
