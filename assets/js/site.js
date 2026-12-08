export async function fetchJSON(url) {
  let response;

  try {
    response = await fetch(url, { cache: "no-cache" });
  } catch {
    throw new Error(`無法載入 ${url}，請確認網路連線。`);
  }

  if (!response.ok) {
    throw new Error(`無法載入 ${url}（HTTP ${response.status}）。`);
  }

  try {
    return await response.json();
  } catch {
    throw new Error(`${url} 不是有效的 JSON。`);
  }
}

export function showError(container, message) {
  const p = document.createElement("p");
  p.className = "error";
  p.textContent = message;
  container.replaceChildren(p);
}
