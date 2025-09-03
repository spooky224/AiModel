// src/Sidebar.js
import React, { useState, useEffect } from "react";
import { 
  processPDF, 
  resetDatabase,
  fetchChats, 
  createChat, 
  updateChat, 
  deleteChat 
} from "./api";

function Sidebar({ pdfFile, setPdfFile, conversation, setConversation, userInput, setUserInput }) {
  const [processing, setProcessing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [processedMsg, setProcessedMsg] = useState("");
  const [editingChatId, setEditingChatId] = useState(null);
  const [tempChatName, setTempChatName] = useState("");

  const [history, setHistory] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null);

  // Load chats from MongoDB
  useEffect(() => {
    const loadChats = async () => {
      try {
        const chatsFromDB = await fetchChats();
        setHistory(chatsFromDB);
      } catch (err) {
        console.error("Error fetching chats:", err);
      }
    };
    loadChats();
  }, []);

  // End conversation
  const handleEndConversation = () => {
    setConversation([]);
    setSelectedChatId(null);
  };

  // Start new chat
  const handleNewChat = () => {
    setConversation([]);
    setSelectedChatId(null);
  };

  // Save current chat (create or update in DB)
  const handleSaveChat = async () => {
    if (conversation.length === 0) return;

    try {
      if (selectedChatId) {
        // Update existing chat
        const chatToUpdate = history.find(c => c._id === selectedChatId);
        const updatedChat = await updateChat(selectedChatId, chatToUpdate.name, conversation);
        setHistory(history.map(c => (c._id === selectedChatId ? updatedChat : c)));
      } else {
        // Create new chat
        const newChatName = `Conversation ${history.length + 1}`;
        const newChat = await createChat(newChatName, conversation);
        setHistory([newChat, ...history]);
        setSelectedChatId(newChat._id);
      }
      setProcessedMsg("💾 Chat saved successfully!");
      setTimeout(() => setProcessedMsg(""), 3000);
    } catch (err) {
      console.error("Error saving chat:", err);
      setProcessedMsg("❌ Error saving chat.");
      setTimeout(() => setProcessedMsg(""), 3000);
    }
  };

  // Load chat from history
  const loadChat = (chat) => {
    setConversation(chat.messages);
    setSelectedChatId(chat._id);
  };

  // Delete chat
  const handleDeleteChat = async (chatId) => {
    try {
      await deleteChat(chatId);
      setHistory(prev => prev.filter(c => c._id !== chatId));
      if (selectedChatId === chatId) {
        setConversation([]);
        setSelectedChatId(null);
      }
      setProcessedMsg("🗑️ Chat deleted successfully!");
      setTimeout(() => setProcessedMsg(""), 3000);
    } catch (err) {
      console.error("Error deleting chat:", err);
      setProcessedMsg("❌ Error deleting chat.");
      setTimeout(() => setProcessedMsg(""), 3000);
    }
  };

  // Start PDF processing
  const handleProcess = async () => {
    if (!pdfFile) return alert("Please upload a PDF first.");
    setProcessing(true);
    const res = await processPDF(pdfFile);
    setProcessing(false);

    setProcessedMsg(
      res.status === "success"
        ? `✅ Processed ${res.orders} PDF successfully!`
        : `❌ Error: ${res.message}`
    );
    setTimeout(() => setProcessedMsg(""), 4000);
  };

  // Reset DB
  const handleReset = async () => {
    const res = await resetDatabase();
    if (res.status === "success") {
      setConversation([]);
      setHistory([]);
      setSelectedChatId(null);
      setProcessedMsg("🗑️ Database erased successfully!");
      setTimeout(() => setProcessedMsg(""), 4000);
    } else {
      setProcessedMsg(`❌ Error: ${res.message}`);
      setTimeout(() => setProcessedMsg(""), 4000);
    }
  };

  // Start editing chat name
  const startEditing = (chat) => {
    setEditingChatId(chat._id);
    setTempChatName(chat.name);
  };

  // Finish editing chat name
  const finishEditing = async (chatId) => {
    const updatedName = tempChatName.trim();
    if (!updatedName) return setEditingChatId(null);

    try {
      const updatedChat = await updateChat(chatId, updatedName, history.find(c => c._id === chatId).messages);
      setHistory(prev => prev.map(c => (c._id === chatId ? updatedChat : c)));
    } catch (err) {
      console.error("Error updating chat name:", err);
    }
    setEditingChatId(null);
    setTempChatName("");
  };
  
  // Sidebar container styles
  const sidebarStyle = {
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    gap: "24px",
    background: "#03045e",
    color: "#ffffff",
    padding: collapsed ? "20px 8px" : "24px 20px",
    width: collapsed ? "64px" : "280px",
    overflow: "hidden",
    boxShadow: "2px 0 12px rgba(0,0,0,0.08)",
    transition: "all 0.3s ease",
    minHeight: "100vh",
  };

  const toggleBtnStyle = {
    background: "none",
    border: "none",
    color: "#ffffff",
    fontSize: "20px",
    cursor: "pointer",
    transition: "transform 0.25s ease, color 0.2s ease",
    marginBottom: "20px",
    marginTop:"50px",
  };

  const headerStyle = {
    fontWeight: 800,
    fontSize: "21px",
    marginBottom: "25px",
    marginTop: "40px",
    letterSpacing: "1px",
  };

  const fileInputStyle = {
    display: "block",
    width: "90%",
    padding: "8px 12px",
    borderRadius: "8px",
    background: "#00b4d8",
    color: "#03045e",
    fontSize: "14px",
    border: "1px solid #ddd",
    cursor: "pointer",
    marginBottom: "25px",
    transition: "all 0.25s ease",
  };

  const actionBtnStyle = {
    display: "block",
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    fontWeight: 500,
    cursor: "pointer",
    border: "none",
    background: "#023e8a",
    color: "#ffffff",
    marginBottom: "10px",
    transition: "all 0.25s ease",
  };

  const resetBtnStyle = {
    display: "block",
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    fontWeight: 500,
    cursor: "pointer",
    border: "none",
    background: "#ae2012",
    color: "#ffffff",
    marginBottom: "10px",
    transition: "all 0.25s ease",
  };



  const hrStyle = {
    border: "none",
    borderTop: "1px solid #caf0f8",
    margin: "16px 0",
    marginTop:"50px",
  };


  const notificationStyle = {
    marginTop: "8px",
    padding: "10px 14px",
    borderRadius: "8px",
    background: processedMsg.startsWith("✅") ? "#007700" : "#8B0000",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 500,
    opacity: 0.95,
    transition: "all 0.3s ease",
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
    textAlign: "center",
    marginBottom:"20px",
  };

  return (
    <div style={sidebarStyle}>
      <div>
        {/* Collapse/Expand Button */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          style={{
            ...toggleBtnStyle,
            padding: "6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#48cae4")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#ffffff")}
        >
          {collapsed ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              fill="currentColor"
              viewBox="0 0 16 16"
            >
              <path
                fillRule="evenodd"
                d="M11.854 4.146a.5.5 0 0 1 0 .708L8.707 8l3.147 3.146a.5.5 0 0 1-.708.708l-3.5-3.5a.5.5 0 0 1 0-.708l3.5-3.5a.5.5 0 0 1 .708 0z"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              fill="currentColor"
              viewBox="0 0 16 16"
            >
              <path
                fillRule="evenodd"
                d="M4.146 4.146a.5.5 0 0 1 .708 0l3.5 3.5a.5.5 0 0 1 0 .708l-3.5 3.5a.5.5 0 0 1-.708-.708L7.293 8 4.146 4.854a.5.5 0 0 1 0-.708z"
              />
            </svg>
          )}
          {!collapsed && <span style={{ fontSize: "14px", fontWeight: 500 }}>Reduce Sidebar</span>}
        </button>

        {/* Header */}
        {!collapsed && <h2 style={headerStyle}>📂 Model Training</h2>}

        {/* File Input */}
        {!collapsed && (
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => setPdfFile(e.target.files[0])}
            style={fileInputStyle}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#0077b6")}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#ddd")}
          />
        )}

        {/* Process & Reset Buttons */}
        {!collapsed && (
          <>
            <div style={{ display: "flex", gap: "10px", marginBottom: "5px" }}>
              <button
                onClick={handleProcess}
                disabled={processing}
                style={{
                  ...actionBtnStyle,
                  flex: 1,
                  opacity: processing ? 0.6 : 1,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#023e8a")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "#0077b6")}
              >
                {processing ? "⏳ Processing..." : "📥  Process"}
              </button>

              <button
                onClick={handleReset}
                style={{ ...resetBtnStyle, flex: 1 }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#9b2226")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "#ae2012")}
              >
                🗑️  Reset
              </button>
            </div>

            {/* Notification */}
            {processedMsg && <div style={notificationStyle}>{processedMsg}</div>}
          </>
        )}

        {/* Chat History */}
        {!collapsed && (
          <>
            <hr style={hrStyle} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
              <h2 style={{ ...headerStyle, fontSize: "21px" }}>💬 Chat History</h2>
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={handleNewChat}>➕</button>
                <button onClick={handleSaveChat}>💾</button>
              </div>
            </div>

            {history.map(chat => (
              <div key={chat._id} style={{ position: "relative", marginBottom: "6px" }}>
                {editingChatId === chat._id ? (
                  <input
                    type="text"
                    value={tempChatName}
                    onChange={e => setTempChatName(e.target.value)}
                    onBlur={() => finishEditing(chat._id)}
                    onKeyDown={e => e.key === "Enter" && finishEditing(chat._id)}
                    autoFocus
                  />
                ) : (
                  <>
                    <button onClick={() => loadChat(chat)} onDoubleClick={() => startEditing(chat)}>
                      {chat.name}
                    </button>
                    <span onClick={() => handleDeleteChat(chat._id)}>✖</span>
                  </>
                )}
              </div>
            ))}
          </>
        )}





      </div>
    </div>
  );
}

export default Sidebar;

