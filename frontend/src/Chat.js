import React, { useEffect, useRef } from "react";
import { askQuestion } from "./api";

function Chat({ conversation, setConversation, userInput, setUserInput }) {
  const chatEndRef = useRef(null);

  const scrollToBottom = () =>
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(scrollToBottom, [conversation]);

  const handleSend = async () => {
    if (!userInput.trim()) return;

    const newUserMsg = { role: "user", content: userInput };
    const thinkingMsg = { role: "ai", content: "🤔 Thinking..." };

    setConversation((prev) => [...prev, newUserMsg, thinkingMsg]);
    setUserInput("");

    const res = await askQuestion(newUserMsg.content);

    setConversation((prev) => {
      const updated = [...prev];
      updated[updated.length - 1].content =
        res.status === "success" ? res.answer : `❌ Error: ${res.message}`;
      return updated;
    });
  };

  const handleVoice = () => {
    if (!window.webkitSpeechRecognition)
      return alert("Voice recognition not supported.");
    const recognition = new window.webkitSpeechRecognition();
    recognition.onresult = (event) =>
      setUserInput(event.results[0][0].transcript);
    recognition.start();
  };

  // ---------- Inline Styles ----------
  const styles = {
    chatMain: {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      padding: "32px",
      background: "#ade8f4",
      marginTop: "20px",
      height: "96%",
    },
    heading: {
      marginBottom: "20px",
      fontSize: "26px",
      fontWeight: 700,
      color: "#90e0ef",
      textAlign: "center",
      letterSpacing: "0.5px",
      background: "linear-gradient(90deg, #00b4d8, #0077b6)",
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
      textShadow: "0 2px 4px rgba(0,0,0,0.1)",
    },
    chatContainer: {
      flex: 1,
      overflowY: "auto",
      padding: "18px",
      borderRadius: "18px",
      background: "#48cae4",
      boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
      marginBottom: "20px",
      display: "flex",
      flexDirection: "column",
    },
    welcomeMsg: {
      color: "#023e8a",
      textAlign: "center",
      marginTop: "24px",
      fontSize: "19px",
      fontWeight: 550,
      lineHeight: "1.6",
      padding: "0 20px",
      background: "rgba(202, 240, 248, 0.25)",
      borderRadius: "12px",
      display: "inline-block",
      marginLeft: "auto",
      marginRight: "auto",
    },
    chatBubble: {
      borderRadius: "20px",
      padding: "12px 18px",
      margin: "8px 0",
      maxWidth: "90%",
      wordWrap: "break-word",
      fontSize: "15px",
      lineHeight: 1.6,
      transition: "all 0.2s ease",
    },
    userMsg: {
      marginLeft: "auto",
      textAlign: "right",
      color: "#ffffff",
      background: "linear-gradient(135deg, #023e8a, #0077b6)",
      boxShadow: "0 3px 10px rgba(3, 4, 94, 0.25)",
    },
    aiMsg: {
      marginRight: "auto",
      textAlign: "left",
      color: "#111827",
      background: "#ade8f4",
      border: "1px solid #90e0ef",
    },
    orderCard: {
      background: "#f3f4f6",
      borderRadius: "12px",
      padding: "12px 18px",
      marginBottom: "12px",
      boxShadow: "0 3px 8px rgba(0,0,0,0.08)",
    },
    status: {
      Pending: { color: "#facc15", fontWeight: "bold" },
      Returned: { color: "#ef4444", fontWeight: "bold" },
      Delivered: { color: "#10b981", fontWeight: "bold" },
    },
    chatInput: {
      display: "flex",
      gap: "10px",
    },
    input: {
      flex: 1,
      padding: "12px 16px",
      borderRadius: "15px",
      border: "1px solid #ade8f4",
      fontSize: "15px",
      transition: "border 0.2s ease",
    },
    button: {
      background: "#023e8a",
      color: "#ffffff",
      border: "none",
      borderRadius: "12px",
      padding: "0 15px",
      fontSize: "16px",
      cursor: "pointer",
      transition: "all 0.25s ease",
    },
    buttonHover: {
      background: "#0077b6",
      transform: "scale(1.07)",
    },
  };

  // ---------- Helper to render orders ----------
  const renderOrderCard = (order) => (
    <div key={order.ID} style={styles.orderCard}>
      <strong>✨ Order ID:</strong> {order.ID}<br />
      <strong>Client:</strong> {order.Client} | <strong>Phone:</strong>{" "}
      {order.Phone}<br />
      <strong>Address:</strong> {order.Address}<br />
      <strong>Status:</strong>{" "}
      <span style={styles.status[order["Delivery Status"]]}>
        {order["Delivery Status"] === "Pending"
          ? "⚠ Pending"
          : order["Delivery Status"] === "Returned"
          ? "❌ Returned"
          : "✅ Delivered"}
      </span>{" "}
      | <strong>Total:</strong> {order.Total}<br />
      <strong>Assigned To:</strong> {order["Assigned To"]} | <strong>Date:</strong>{" "}
      {order.Date}<br />
      <strong>Source:</strong> {order.Source}<br />
      <strong>Products:</strong>
      <ul>
        {order.Products.map((p, idx) => (
          <li key={idx}>
            🎽 {p["Product name"]}, {p.Color}, Size {p.Size}, Qty {p.Qty}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div style={styles.chatMain}>
      <h3 style={styles.heading}>🤖 JEANZ AI Assistant</h3>
      <div style={styles.chatContainer}>
        {conversation.length === 0 && (
          <p style={styles.welcomeMsg}>
            💬 Hi there! I’m <strong>JEANZ AI</strong> — ask me anything about orders, products, or customers.
          </p>
        )}

        {conversation.map((msg, idx) => {
          // Check if AI message contains JSON orders
          try {
            const data = JSON.parse(msg.content);
            if (data.orders) {
              return data.orders.map((order) => renderOrderCard(order));
            }
          } catch (e) {}

          return (
            <div
              key={idx}
              style={{
                ...styles.chatBubble,
                ...(msg.role === "user" ? styles.userMsg : styles.aiMsg),
              }}
            >
              <div style={{ whiteSpace: "pre-wrap", fontFamily: "monospace", lineHeight: "1.5" }}>
                {msg.content}
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef}></div>
      </div>

      <div style={styles.chatInput}>
        <input
          type="text"
          value={userInput}
          placeholder="Type your question..."
          onChange={(e) => setUserInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          style={styles.input}
        />
        <button
          style={styles.button}
          onMouseEnter={(e) => Object.assign(e.currentTarget.style, styles.buttonHover)}
          onMouseLeave={(e) => Object.assign(e.currentTarget.style, styles.button)}
          onClick={handleVoice}
        >
          🎤
        </button>
        <button
          style={styles.button}
          onMouseEnter={(e) => Object.assign(e.currentTarget.style, styles.buttonHover)}
          onMouseLeave={(e) => Object.assign(e.currentTarget.style, styles.button)}
          onClick={handleSend}
        >
          ✈️
        </button>
        <button
          style={styles.button}
          onMouseEnter={(e) => Object.assign(e.currentTarget.style, styles.buttonHover)}
          onMouseLeave={(e) => Object.assign(e.currentTarget.style, styles.button)}
          onClick={() => setUserInput("")}
        >
          ❌
        </button>
      </div>
    </div>
  );
}

export default Chat;
