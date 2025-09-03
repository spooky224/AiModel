import mongoose from "mongoose";

const mongoURI = process.env.MONGO_URI; // ONLY use env variable

mongoose.connect(mongoURI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ MongoDB connection error:", err));

export default mongoose;
