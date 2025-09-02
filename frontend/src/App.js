import React, { useState } from "react";
import Sidebar from "./Sidebar";
import Chat from "./Chat";
import "./styles.css";

function App() {
  const [conversation, setConversation] = useState([]);
  const [userInput, setUserInput] = useState("");
  const [pdfFile, setPdfFile] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="app-container">
      <Sidebar
        pdfFile={pdfFile}
        setPdfFile={setPdfFile}
        conversation={conversation}
        setConversation={setConversation}
        userInput={userInput}
        setUserInput={setUserInput}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />
      <Chat
        conversation={conversation}
        setConversation={setConversation}
        userInput={userInput}
        setUserInput={setUserInput}
      />
    </div>
  );
}

export default App;
