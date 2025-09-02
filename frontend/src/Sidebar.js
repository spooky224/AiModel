// src/Sidebar.js
import React, { useState } from "react";
import { processPDF, resetDatabase } from "./api";



function Sidebar({ pdfFile, setPdfFile, conversation, setConversation, userInput, setUserInput }) {
  const [processing, setProcessing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [processedMsg, setProcessedMsg] = useState("");
  const [editingChatId, setEditingChatId] = useState(null);
  const [tempChatName, setTempChatName] = useState("");

  // Chat history state
  const [history, setHistory] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null); // tracks which chat is selected

  // End current conversation
  const handleEndConversation = () => {
    setConversation([]);
    setSelectedChatId(null);
  };

  // Start a new chat
  const handleNewChat = () => {
    setConversation([]);
    setSelectedChatId(null);
  };

  // Save the current chat
  const handleSaveChat = () => {
    if (conversation.length === 0) return;

    if (selectedChatId) {
      // Update existing chat
      setHistory(history.map(chat =>
        chat.id === selectedChatId ? { ...chat, messages: [...conversation] } : chat
      ));
    } else {
      // Create new chat
      const newChat = {
        id: Date.now(),
        name: `Conversation ${history.length + 1}`,
        messages: [...conversation],
      };
      setHistory([newChat, ...history]);
      setSelectedChatId(newChat.id);
    }
  };

  // Load a chat from history
  const loadChat = (chat) => {
    setConversation(chat.messages);
    setSelectedChatId(chat.id);
  };

  const handleProcess = async () => {
    if (!pdfFile) {
      alert("Please upload a PDF first.");
      return;
    }
    setProcessing(true);
    const res = await processPDF(pdfFile);
    setProcessing(false);

    if (res.status === "success") {
      setProcessedMsg(`✅ Processed ${res.orders} pdf successfully!`);
    } else {
      setProcessedMsg(`❌ Error: ${res.message}`);
    }

    // Auto-hide notification after 4s
    setTimeout(() => setProcessedMsg(""), 4000);
  };

  const handleReset = async () => {
    const res = await resetDatabase();
    if (res.status === "success") {
      setConversation([]);
      setProcessedMsg("🗑️ Database erased successfully!");
      setTimeout(() => setProcessedMsg(""), 4000);
    } else {
      setProcessedMsg(`❌ Error: ${res.message}`);
      setTimeout(() => setProcessedMsg(""), 4000);
    }
  };

  const startEditing = (chat) => {
    setEditingChatId(chat.id);
    setTempChatName(chat.name);
  };
  
  const finishEditing = (chatId) => {
    setHistory((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, name: tempChatName || c.name } : c))
    );
    setEditingChatId(null);
    setTempChatName("");
  };
  
  const handleDeleteChat = (chatId) => {
    setHistory((prev) => prev.filter((c) => c.id !== chatId));
    if (selectedChatId === chatId) {
      setSelectedChatId(null);
      setConversation([]);
    }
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

        {/* Chat History Section */}
        {!collapsed && (
          <>
            <hr style={hrStyle} />

            {/* Header with action icons */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
              <h2 style={{ ...headerStyle, marginBottom: 10, fontSize: "21px" }}>💬 Chat History</h2>

              <div style={{ display: "flex", gap: "15px" }}>
                {/* New Chat Icon */}
                <button
                  onClick={handleNewChat}
                  title="New Chat"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "none",
                    background: "#caf0f8",
                    color: "#ffffff",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.25s ease",
                    marginTop:"28px",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#48cae4")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#caf0f8")}
                >
                  ➕
                </button>

                {/* Save Chat Icon */}
                <button
                  onClick={handleSaveChat}
                  title="Save Chat"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "none",
                    background: "#caf0f8",
                    color: "#ffffff",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.25s ease",
                    marginTop:"28px",

                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#48cae4")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#caf0f8")}
                >
                  💾
                </button>
              </div>
            </div>

            {/* List of saved chats */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {history.map((chat) => (
                <div key={chat.id} style={{ marginBottom: "6px", position: "relative" }}>
                  {editingChatId === chat.id ? (
                    // Editable input
                    <input
                      type="text"
                      value={tempChatName}
                      onChange={(e) => setTempChatName(e.target.value)}
                      onBlur={() => finishEditing(chat.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") finishEditing(chat.id);
                      }}
                      autoFocus
                      style={{
                        width: "90%",
                        padding: "8px 12px",
                        borderRadius: "6px",
                        fontSize: "14px",
                        border: "1px solid #90e0ef",
                      }}
                    />
                  ) : (
                    <>
                      {/* Regular button */}
                      <button
                        onClick={() => loadChat(chat)}
                        onDoubleClick={() => startEditing(chat)}
                        style={{
                          display: "block",
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          fontSize: "14px",
                          border: "1px solid #90e0ef",
                          background: "#0077b6",
                          color: "#ffffff",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "all 0.25s ease",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#48cae4")}
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = "#0077b6")
                        }
                      >
                        {chat.name}
                      </button>

                      {/* Delete icon */}
                      <span
                        onClick={() => handleDeleteChat(chat.id)}
                        style={{
                          position: "absolute",
                          top: "5px",
                          right: "6px",
                          fontSize: "20px",
                          color: "#ff4d4f",
                          cursor: "pointer",
                          transition: "color 0.2s ease",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = "#ff1a1a")}
                        onMouseLeave={(e) => (e.currentTarget.style.color = "#ff4d4f")}
                        title="Delete conversation"
                      >
                        ✖
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>

          </>
        )}





      </div>
    </div>
  );
}

export default Sidebar;

