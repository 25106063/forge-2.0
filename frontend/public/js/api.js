const API_URL = "/api/auth";

async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem("forge_token");
  if (token) headers.Authorization = `Token ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}/${path}/`, {
      method, headers, body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Cannot reach the server. Check that the backend is running.");
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const text = data
      ? Object.values(data).flat().join("\n")
      : `Request failed (${response.status}).`;
    const error = new Error(text);
    error.status = response.status;
    throw error;
  }
  return data;
}
