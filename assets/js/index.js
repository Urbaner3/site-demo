import { fetchJSON, showError } from "./site.js";

const list = document.querySelector("#project-list");
const year = document.querySelector("#year");

year.textContent = new Date().getFullYear();

try {
  const projects = await fetchJSON("data/projects.json");

  if (!Array.isArray(projects) || projects.length === 0) {
    list.innerHTML = '<p class="empty">目前還沒有專案。</p>';
  } else {
    list.replaceChildren(...projects.map(renderProject));
  }
} catch (error) {
  showError(list, error.message);
}

function renderProject(project) {
  const article = document.createElement("article");
  article.className = "card";

  const title = document.createElement("h3");
  const link = document.createElement("a");
  link.href = project.path;
  link.textContent = project.title || project.name;
  title.appendChild(link);

  const description = document.createElement("p");
  description.textContent = project.description || "";

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = [project.name, project.created].filter(Boolean).join(" · ");

  article.append(title, description, meta);
  return article;
}
