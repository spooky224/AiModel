// src/api.js
const BASE_URL = "http://localhost:8000"; // FastAPI backend URL
const MONGO_BASE_URL = "http://localhost:5001/api/chats";

export async function processPDF(file) {
const formData = new FormData();
formData.append("file", file);

const response = await fetch(`${BASE_URL}/process`, {
    method: "POST",
    body: formData,
});

return response.json();
}

export async function askQuestion(question) {
const formData = new FormData();
formData.append("question", question);

const response = await fetch(`${BASE_URL}/ask`, {
    method: "POST",
    body: formData,
});

return response.json();
}

export async function resetDatabase() {
const response = await fetch(`${BASE_URL}/reset`, {
    method: "POST",
});

return response.json();
}

// Fetch all chats
export async function fetchChats() {
const response = await fetch(MONGO_BASE_URL);
return response.json();
}

// Create a new chat
export async function createChat(name, messages) {
const response = await fetch(MONGO_BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, messages }),
});
return response.json();
}

// Update an existing chat
export async function updateChat(id, name, messages) {
const response = await fetch(`${MONGO_BASE_URL}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, messages }),
});
return response.json();
}

// Delete a chat
export async function deleteChat(id) {
const response = await fetch(`${MONGO_BASE_URL}/${id}`, {
    method: "DELETE",
});
return response.json();
}
