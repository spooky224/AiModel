// src/api.js
const BASE_URL = "http://localhost:8000"; // FastAPI backend URL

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
