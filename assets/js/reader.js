import { marked } from "./vendor/marked/marked.esm.js";
import DOMPurify from "./vendor/dompurify/purify.es.mjs";

const PREFS_KEY = "site-demo:reader:prefs";
const LEGACY_PREFS_KEY = "reader-prefs";
const DRAFT_KEY = "site-demo:reader:draft";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DRAFT_CHARS = 200000;
const MAX_TOC_ITEMS = 60;
const FS_MIN = 14;
const FS_MAX = 28;
const DEFAULT_PREFS = Object.freeze({
  fs: 18,
  theme: "light",
  font: "sans",
  autosave: true,
});
const THEMES = ["light", "sepia", "dark"];
const FONTS = ["sans", "serif"];
const ALLOWED_EXTENSIONS = new Set(["txt", "md", "markdown", "html", "htm", "docx", "pdf"]);
const FORMAT_LABELS = {
  markdown: "Markdown",
  html: "HTML",
  text: "純文字",
  docx: "DOCX",
  pdf: "PDF",
};
const PURIFY_CONFIG = {
  FORBID_TAGS: [
    "style",
    "script",
    "iframe",
    "object",
    "embed",
    "form",
    "input",
    "button",
    "select",
    "textarea",
    "option",
    "link",
    "meta",
    "base",
    "canvas",
    "video",
    "audio",
    "source",
    "track",
    "svg",
    "math",
    "dialog",
    "template",
  ],
  FORBID_ATTR: [
    "style",
    "class",
    "id",
    "src",
    "srcset",
    "sizes",
    "target",
    "autofocus",
    "contenteditable",
    "tabindex",
  ],
  ALLOW_DATA_ATTR: false,
};
const CJK_RE = /[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/u;
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const els = {
  bar: document.querySelector("#bar"),
  inputView: document.querySelector("#input-view"),
  readerView: document.querySelector("#reader-view"),
  form: document.querySelector("#reader-form"),
  docTitleInput: document.querySelector("#doc-title-input"),
  sourceText: document.querySelector("#source-text"),
  fileInput: document.querySelector("#file-input"),
  dropZone: document.querySelector("#drop-zone"),
  fileStatus: document.querySelector("#file-status"),
  fileName: document.querySelector("#file-name"),
  removeFileBtn: document.querySelector("#remove-file-btn"),
  startBtn: document.querySelector("#start-btn"),
  sampleBtn: document.querySelector("#sample-btn"),
  inputStatus: document.querySelector("#input-status"),
  autosaveToggle: document.querySelector("#autosave-toggle"),
  clearDraftBtn: document.querySelector("#clear-draft-btn"),
  saveNote: document.querySelector("#save-note"),
  editBtn: document.querySelector("#edit-btn"),
  decBtn: document.querySelector("#dec"),
  incBtn: document.querySelector("#inc"),
  tocToggle: document.querySelector("#toc-toggle"),
  tocPanel: document.querySelector("#toc-panel"),
  tocList: document.querySelector("#toc-list"),
  docTitle: document.querySelector("#doc-title"),
  metaFormat: document.querySelector("#meta-format"),
  readingTime: document.querySelector("#rt"),
  content: document.querySelector("#content"),
};

const state = {
  prefs: loadPrefs(),
  pendingFile: null,
  current: null,
  busy: false,
};

let draftTimer = null;
let mammothPromise = null;
let pdfjsPromise = null;

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function truncate(text, max) {
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max).join("")}…` : text;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function textToHtml(text) {
  const normalized = String(text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n[ \t]*\n+/)
    .map((block) => {
      const lines = block.split("\n").map((line) => escapeHtml(line.trimEnd()));
      return `<p>${lines.join("<br>")}</p>`;
    })
    .join("");
}

function markdownToHtml(text) {
  return marked.parse(String(text ?? ""), { async: false, gfm: true, breaks: true });
}

function looksLikeHtml(text) {
  const trimmed = String(text ?? "").trimStart();
  if (!trimmed) return false;
  if (/^<!doctype\s+html/i.test(trimmed)) return true;
  const startsWithHtmlBlock = /^<(?:html|head|body|article|main|section|div|p|h[1-6]|ul|ol|table|blockquote|figure)(?:\s|>)/i.test(
    trimmed
  );
  return startsWithHtmlBlock && /<\/[a-z][\w:-]*\s*>/i.test(trimmed);
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY) || localStorage.getItem(LEGACY_PREFS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      fs: clampInt(parsed.fs, FS_MIN, FS_MAX, DEFAULT_PREFS.fs),
      theme: THEMES.includes(parsed.theme) ? parsed.theme : DEFAULT_PREFS.theme,
      font: FONTS.includes(parsed.font) ? parsed.font : DEFAULT_PREFS.font,
      autosave: typeof parsed.autosave === "boolean" ? parsed.autosave : DEFAULT_PREFS.autosave,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
  } catch {
  }
}

function applyPrefs() {
  const prefs = state.prefs;
  document.documentElement.style.setProperty("--fs", `${prefs.fs}px`);
  document.documentElement.dataset.theme = prefs.theme;
  document.documentElement.dataset.font = prefs.font;
  document.querySelectorAll("[data-t]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.t === prefs.theme));
  });
  document.querySelectorAll("[data-f]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.f === prefs.font));
  });
  els.autosaveToggle.checked = prefs.autosave;
}

function setInputStatus(message = "", isError = false) {
  els.inputStatus.textContent = message;
  els.inputStatus.classList.toggle("error", Boolean(isError));
}

function setSaveNote(message, isError = false) {
  els.saveNote.textContent = message;
  els.saveNote.classList.toggle("error", Boolean(isError));
}

function setBusy(busy, message) {
  state.busy = busy;
  els.startBtn.disabled = busy;
  els.sampleBtn.disabled = busy;
  els.form.setAttribute("aria-busy", String(busy));
  if (message) setInputStatus(message);
}

function formatErrorMessage(error) {
  const message = error && typeof error.message === "string" ? error.message : "";
  return message || "處理失敗，請確認內容或檔案格式後再試。";
}

function updateDocumentTitle(titleText) {
  document.title = `${titleText} · site-demo`;
}

function updateProgress() {
  if (els.readerView.hidden) {
    els.bar.style.width = "0%";
    return;
  }
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const percent = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
  els.bar.style.width = `${percent}%`;
}

function showInputView({ focus = false } = {}) {
  els.readerView.hidden = true;
  els.inputView.hidden = false;
  els.bar.hidden = true;
  els.tocPanel.hidden = true;
  els.tocToggle.setAttribute("aria-expanded", "false");
  updateDocumentTitle("閱讀器模板");
  updateProgress();
  if (focus) els.sourceText.focus();
}

function showReaderView() {
  els.inputView.hidden = true;
  els.readerView.hidden = false;
  els.bar.hidden = false;
  updateDocumentTitle(state.current?.title || "閱讀");
}

function replaceMediaWithPlaceholders(root) {
  root.querySelectorAll("img, picture").forEach((element) => {
    let alt = "";
    if (element.tagName === "IMG") {
      alt = normalizeText(element.getAttribute("alt") || "");
    } else {
      alt = normalizeText(element.querySelector("img[alt]")?.getAttribute("alt") || "");
    }
    const placeholder = alt ? `[圖片：${alt}]` : "[圖片]";
    element.replaceWith(document.createTextNode(placeholder));
  });
}

function sanitizeHtml(rawHtml) {
  const clean = DOMPurify.sanitize(String(rawHtml ?? ""), PURIFY_CONFIG);
  const holder = document.createElement("div");
  holder.innerHTML = clean;
  replaceMediaWithPlaceholders(holder);
  holder.querySelectorAll("a[href]").forEach((link) => {
    link.setAttribute("rel", "noopener noreferrer");
  });
  return holder;
}

function buildToc(root) {
  const items = [];
  const headingElements = Array.from(root.querySelectorAll("h1, h2, h3")).filter((element) =>
    normalizeText(element.textContent)
  );
  if (headingElements.length > 0) {
    for (const element of headingElements.slice(0, MAX_TOC_ITEMS)) {
      const id = `sec-${items.length + 1}`;
      const label = normalizeText(element.textContent);
      element.id = id;
      element.classList.add("scroll-target");
      items.push({ id, label: truncate(label, 48), level: Number(element.tagName.slice(1)) || 2 });
    }
    return items;
  }
  const paragraphElements = Array.from(root.querySelectorAll("p")).filter((element) =>
    normalizeText(element.textContent)
  );
  if (paragraphElements.length < 2) return items;
  for (const element of paragraphElements.slice(0, MAX_TOC_ITEMS)) {
    const id = `sec-${items.length + 1}`;
    const label = normalizeText(element.textContent);
    element.id = id;
    element.classList.add("scroll-target");
    items.push({ id, label: truncate(label, 24), level: 2 });
  }
  return items;
}

function buildReaderDocument(rawHtml, preferredTitle = "") {
  const holder = sanitizeHtml(rawHtml);
  let title = normalizeText(preferredTitle);
  if (!title) {
    const firstH1 = holder.querySelector("h1");
    if (firstH1) {
      title = normalizeText(firstH1.textContent);
      if (title) firstH1.remove();
    }
  }
  if (!title) title = "未命名文件";
  const textLength = normalizeText(holder.textContent).length;
  if (!textLength) throw new Error("沒有可顯示的文字內容。");
  const toc = buildToc(holder);
  return { title, html: holder.innerHTML, toc, textLength };
}

function closeToc() {
  els.tocPanel.hidden = true;
  els.tocToggle.setAttribute("aria-expanded", "false");
}

function toggleToc() {
  const willOpen = els.tocPanel.hidden;
  els.tocPanel.hidden = !willOpen;
  els.tocToggle.setAttribute("aria-expanded", String(willOpen));
}

function renderToc(items) {
  const hasToc = items.length > 0;
  els.tocToggle.hidden = !hasToc;
  if (!hasToc) {
    els.tocList.replaceChildren();
    closeToc();
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const li = document.createElement("li");
    li.className = `toc-item toc-level-${Math.min(3, Math.max(1, item.level))}`;
    const link = document.createElement("a");
    link.href = `#${item.id}`;
    link.textContent = item.label;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.getElementById(item.id);
      closeToc();
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        if (window.history?.replaceState) window.history.replaceState(null, "", `#${item.id}`);
      }
    });
    li.append(link);
    fragment.append(li);
  }
  els.tocList.replaceChildren(fragment);
}

function openDocument({ doc, raw = null, format = "markdown", formatLabel = "", inputTitle = "" }) {
  const label = formatLabel || FORMAT_LABELS[format] || "文字";
  state.current = { ...doc, raw, format, formatLabel: label, inputTitle };
  els.docTitle.textContent = doc.title;
  els.metaFormat.textContent = label;
  els.content.innerHTML = doc.html;
  els.readingTime.textContent = String(Math.max(1, Math.round(doc.textLength / 400)));
  renderToc(doc.toc);
  showReaderView();
  window.scrollTo(0, 0);
  updateProgress();
  setInputStatus("");
  setSaveNote("草稿只存在此瀏覽器，不會上傳。");
  cancelDraftTimer();
  persistDraft("reader");
}

function clearDraftStorage() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
  }
}

function persistDraft(view) {
  if (!state.prefs.autosave) return;
  const current = state.current;
  const rawValue = current && current.raw != null ? current.raw : els.sourceText.value || "";
  const format = current?.format ?? (looksLikeHtml(els.sourceText.value) ? "html" : "markdown");
  const draft = {
    view,
    inputTitle: els.docTitleInput.value,
    title: current?.title ?? "",
    raw: rawValue,
    html: current?.html ?? "",
    format,
    formatLabel: current?.formatLabel ?? FORMAT_LABELS[format] ?? "文字",
    savedAt: Date.now(),
  };
  if ((draft.raw?.length || 0) > MAX_DRAFT_CHARS || (draft.html?.length || 0) > MAX_DRAFT_CHARS) {
    setSaveNote(`內容超過 ${MAX_DRAFT_CHARS.toLocaleString()} 字元，未自動保存草稿。`, true);
    return;
  }
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    setSaveNote("無法保存草稿（瀏覽器儲存空間不足或已停用）。", true);
  }
}

function cancelDraftTimer() {
  if (draftTimer) {
    window.clearTimeout(draftTimer);
    draftTimer = null;
  }
}

function scheduleDraftSave() {
  window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(() => {
    draftTimer = null;
    if (!state.prefs.autosave) return;
    persistDraft("input");
  }, 400);
}

function readDraft() {
  if (!state.prefs.autosave) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function restoreDraft() {
  const draft = readDraft();
  if (!draft) return false;
  if (draft.view === "reader" && typeof draft.html === "string" && draft.html.trim()) {
    try {
      const doc = buildReaderDocument(draft.html, typeof draft.title === "string" ? draft.title : "");
      const format = typeof draft.format === "string" ? draft.format : "markdown";
      const formatLabel =
        typeof draft.formatLabel === "string" ? draft.formatLabel : FORMAT_LABELS[format] || "文字";
      const raw = typeof draft.raw === "string" ? draft.raw : null;
      const inputTitle =
        typeof draft.inputTitle === "string" ? draft.inputTitle : typeof draft.title === "string" ? draft.title : "";
      els.docTitleInput.value = inputTitle;
      els.sourceText.value = raw ?? "";
      openDocument({ doc, raw, format, formatLabel, inputTitle });
      return true;
    } catch {
    }
  }
  els.docTitleInput.value =
    typeof draft.inputTitle === "string"
      ? draft.inputTitle
      : typeof draft.title === "string"
        ? draft.title
        : "";
  els.sourceText.value = typeof draft.raw === "string" ? draft.raw : "";
  showInputView();
  setInputStatus("已還原上次草稿。");
  return true;
}

function getExtension(name) {
  const index = String(name).lastIndexOf(".");
  return index >= 0 ? String(name).slice(index + 1).toLowerCase() : "";
}

function clearPendingFile({ silent = false } = {}) {
  state.pendingFile = null;
  els.fileName.textContent = "";
  els.fileStatus.hidden = true;
  els.fileInput.value = "";
  if (!silent) setInputStatus("");
}

function acceptFile(file) {
  if (!file) return;
  const extension = getExtension(file.name);
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    clearPendingFile({ silent: true });
    setInputStatus("不支援的檔案格式，請選擇 .txt、.md、.html、.docx 或 .pdf。", true);
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    clearPendingFile({ silent: true });
    setInputStatus("檔案超過 10 MB 上限，請改用較小的檔案。", true);
    return;
  }
  state.pendingFile = file;
  els.fileName.textContent = file.name;
  els.fileStatus.hidden = false;
  setInputStatus("已選擇檔案，按「開始閱讀」處理。");
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("無法載入 DOCX 解析元件。"));
    document.head.append(script);
  });
}

function loadMammoth() {
  if (window.mammoth) return Promise.resolve(window.mammoth);
  if (!mammothPromise) {
    const src = new URL("./vendor/mammoth/mammoth.browser.min.js", import.meta.url).href;
    mammothPromise = loadScript(src)
      .then(() => {
        if (!window.mammoth) throw new Error("DOCX 解析元件載入失敗。");
        return window.mammoth;
      })
      .catch((error) => {
        mammothPromise = null;
        throw error;
      });
  }
  return mammothPromise;
}

async function convertDocx(file) {
  setInputStatus("正在載入 DOCX 元件…");
  const mammoth = await loadMammoth();
  setInputStatus("正在擷取 DOCX 內容…");
  const arrayBuffer = await file.arrayBuffer();
  let result;
  try {
    result = await mammoth.convertToHtml(
      { arrayBuffer },
      { convertImage: mammoth.images.imgElement(() => ({ src: "" })) }
    );
  } catch (error) {
    console.error(error);
    throw new Error("無法讀取 DOCX 檔案，檔案可能損毀或格式不支援。");
  }
  if (!result || typeof result.value !== "string" || !result.value.trim()) {
    throw new Error("DOCX 檔案沒有可顯示的文字內容。");
  }
  return result.value;
}

function loadPdfjs() {
  if (!pdfjsPromise) {
    const moduleUrl = new URL("./vendor/pdfjs/pdf.min.mjs", import.meta.url).href;
    pdfjsPromise = import(moduleUrl)
      .then((module) => {
        module.GlobalWorkerOptions.workerSrc = new URL(
          "./vendor/pdfjs/pdf.worker.min.mjs",
          import.meta.url
        ).href;
        return module;
      })
      .catch((error) => {
        console.error(error);
        pdfjsPromise = null;
        throw new Error("無法載入 PDF 解析元件。");
      });
  }
  return pdfjsPromise;
}

function isCjkChar(char) {
  return Boolean(char) && CJK_RE.test(char);
}

function shouldInsertLineSpace(previousText, nextText) {
  if (!previousText || !nextText) return false;
  const previousChar = previousText[previousText.length - 1];
  const nextChar = nextText[0];
  if (isCjkChar(previousChar) && isCjkChar(nextChar)) return false;
  if (/[，。！？；：、）」』】》,.!?;:)\]}]/.test(nextChar)) return false;
  if (/[（「『【《(\[{]/.test(previousChar)) return false;
  return true;
}

function buildPdfLines(items) {
  const mapped = [];
  for (const item of items) {
    if (!item || typeof item.str !== "string" || !item.str.trim()) continue;
    const transform =
      Array.isArray(item.transform) && item.transform.length >= 6 ? item.transform : [1, 0, 0, 1, 0, 0];
    const height = Math.abs(Number(item.height) || transform[3] || transform[0]) || 10;
    const width = Number(item.width) || Math.max(1, item.str.length) * height * 0.5;
    mapped.push({
      str: item.str,
      x: Number(transform[4]) || 0,
      y: Number(transform[5]) || 0,
      width,
      height,
    });
  }
  mapped.sort((a, b) => b.y - a.y || a.x - b.x);

  const groups = [];
  for (const item of mapped) {
    const last = groups[groups.length - 1];
    if (last) {
      const referenceY = last.items[0].y;
      const tolerance = Math.max(2, Math.min(last.height, item.height) * 0.35);
      if (Math.abs(item.y - referenceY) <= tolerance) {
        const count = last.items.length;
        last.y = (last.y * count + item.y) / (count + 1);
        last.items.push(item);
        last.height = Math.max(last.height, item.height);
        continue;
      }
    }
    groups.push({ y: item.y, height: item.height, items: [item] });
  }

  const lines = [];
  for (const group of groups) {
    group.items.sort((a, b) => a.x - b.x);
    let text = "";
    let previous = null;
    for (const item of group.items) {
      if (previous) {
        const gap = item.x - previous.end;
        const averageHeight = (previous.height + item.height) / 2 || 10;
        if (gap > averageHeight * 0.18 && shouldInsertLineSpace(text, item.str)) {
          text += " ";
        }
      }
      text += item.str;
      previous = { end: item.x + item.width, height: item.height };
    }
    const cleaned = text.replace(/^[ \t]+|[ \t]+$/g, "");
    if (cleaned) lines.push({ text: cleaned, y: group.y, height: group.height });
  }
  return lines;
}

function joinPdfLines(previous, next) {
  if (previous.endsWith("-") && /^[A-Za-z]/.test(next)) return previous.slice(0, -1) + next;
  const previousChar = previous.slice(-1);
  const nextChar = next.charAt(0);
  if (isCjkChar(previousChar) || isCjkChar(nextChar)) return previous + next;
  if (/^[，。！？；：、）」』】》,.!?;:)\]}]/.test(nextChar)) return previous + next;
  return `${previous} ${next}`;
}

function textItemsToParagraphs(items) {
  const lines = buildPdfLines(items);
  if (lines.length === 0) return [];
  const paragraphs = [];
  let current = "";
  let previousLine = null;
  for (const line of lines) {
    if (!current) {
      current = line.text;
      previousLine = line;
      continue;
    }
    const gap = previousLine.y - line.y;
    const averageHeight = ((previousLine.height || 10) + (line.height || 10)) / 2;
    if (gap > averageHeight * 1.65) {
      paragraphs.push(current);
      current = line.text;
    } else {
      current = joinPdfLines(current, line.text);
    }
    previousLine = line;
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}

async function extractPdfText(arrayBuffer, onProgress) {
  const pdfjs = await loadPdfjs();
  const base = new URL("./vendor/pdfjs/", import.meta.url).href;
  let pdf;
  try {
    pdf = await pdfjs.getDocument({
      data: new Uint8Array(arrayBuffer),
      cMapUrl: `${base}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${base}standard_fonts/`,
      wasmUrl: `${base}wasm/`,
      iccUrl: `${base}iccs/`,
      verbosity: 0,
    }).promise;
  } catch (error) {
    console.error(error);
    if (error?.name === "PasswordException") throw new Error("此 PDF 有密碼保護，無法讀取。");
    throw new Error("無法讀取 PDF，檔案可能損毀或格式不支援。");
  }
  try {
    const paragraphs = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      if (typeof onProgress === "function") onProgress(pageNumber, pdf.numPages);
      const content = await page.getTextContent();
      if (Array.isArray(content?.items)) {
        paragraphs.push(...textItemsToParagraphs(content.items));
      }
      if (typeof page.cleanup === "function") page.cleanup();
    }
    return paragraphs.join("\n\n").trim();
  } catch (error) {
    console.error(error);
    if (error?.name === "PasswordException") throw new Error("此 PDF 有密碼保護，無法讀取。");
    throw new Error("擷取 PDF 文字時發生錯誤，檔案可能損毀或格式不支援。");
  } finally {
    try {
      await pdf.destroy();
    } catch {
    }
  }
}

async function handleStart() {
  if (state.busy) return;
  const inputTitle = els.docTitleInput.value;
  setInputStatus("");

  if (state.pendingFile) {
    const file = state.pendingFile;
    setBusy(true, `正在讀取 ${file.name}…`);
    try {
      const extension = getExtension(file.name);
      let rawHtml = "";
      let raw = null;
      let formatKey = extension;
      if (extension === "txt") {
        const text = await file.text();
        if (!text.trim()) throw new Error("檔案內容是空的。");
        raw = text;
        rawHtml = textToHtml(text);
        formatKey = "text";
      } else if (extension === "md" || extension === "markdown") {
        const text = await file.text();
        if (!text.trim()) throw new Error("檔案內容是空的。");
        raw = text;
        rawHtml = markdownToHtml(text);
        formatKey = "markdown";
      } else if (extension === "html" || extension === "htm") {
        const text = await file.text();
        if (!text.trim()) throw new Error("檔案內容是空的。");
        raw = text;
        rawHtml = text;
        formatKey = "html";
      } else if (extension === "docx") {
        rawHtml = await convertDocx(file);
        formatKey = "docx";
      } else if (extension === "pdf") {
        setInputStatus("正在載入 PDF 元件…");
        const arrayBuffer = await file.arrayBuffer();
        const text = await extractPdfText(arrayBuffer, (pageNumber, totalPages) => {
          setInputStatus(`正在擷取 PDF 文字（第 ${pageNumber}/${totalPages} 頁）…`);
        });
        if (!normalizeText(text)) {
          throw new Error("此 PDF 沒有可擷取的文字（可能是掃描影像檔），請改用 DOCX、Markdown 或文字檔。");
        }
        rawHtml = textToHtml(text);
        formatKey = "pdf";
      } else {
        throw new Error("不支援的檔案格式。");
      }
      if (!rawHtml || !String(rawHtml).trim()) throw new Error("檔案沒有可顯示的內容。");
      const doc = buildReaderDocument(rawHtml, inputTitle);
      openDocument({ doc, raw, format: formatKey, formatLabel: FORMAT_LABELS[formatKey] || "文字", inputTitle });
    } catch (error) {
      console.error(error);
      setInputStatus(formatErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
    return;
  }

  const text = els.sourceText.value;
  if (!text.trim()) {
    setInputStatus("請先貼上文字，或選擇要上傳的檔案。", true);
    els.sourceText.focus();
    return;
  }
  try {
    const isHtml = looksLikeHtml(text);
    const formatKey = isHtml ? "html" : "markdown";
    const rawHtml = isHtml ? text : markdownToHtml(text);
    const doc = buildReaderDocument(rawHtml, inputTitle);
    openDocument({ doc, raw: text, format: formatKey, formatLabel: FORMAT_LABELS[formatKey], inputTitle });
  } catch (error) {
    console.error(error);
    setInputStatus(formatErrorMessage(error), true);
  }
}

async function handleSample() {
  if (state.busy) return;
  setBusy(true, "正在載入示範文章…");
  try {
    const response = await fetch("../data/render-sample.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`無法載入示範文章（HTTP ${response.status}）。`);
    const data = await response.json();
    if (!data || typeof data.markdown !== "string") throw new Error("示範文章資料格式錯誤。");
    const title = typeof data.title === "string" ? data.title : "";
    els.docTitleInput.value = title;
    els.sourceText.value = data.markdown;
    clearPendingFile({ silent: true });
    const doc = buildReaderDocument(markdownToHtml(data.markdown), title);
    openDocument({ doc, raw: data.markdown, format: "markdown", formatLabel: FORMAT_LABELS.markdown, inputTitle: title });
  } catch (error) {
    console.error(error);
    const message =
      error instanceof TypeError
        ? "無法載入示範文章，請以本機 HTTP 伺服器開啟頁面（例如 python -m http.server 8000）。"
        : formatErrorMessage(error);
    setInputStatus(message, true);
  } finally {
    setBusy(false);
  }
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.busy) void handleStart();
});
els.sampleBtn.addEventListener("click", () => {
  if (!state.busy) void handleSample();
});
els.fileInput.addEventListener("change", () => {
  const file = els.fileInput.files?.[0];
  if (file) acceptFile(file);
});
els.removeFileBtn.addEventListener("click", () => {
  clearPendingFile();
  setInputStatus("已移除檔案。");
});
["dragenter", "dragover"].forEach((type) => {
  els.dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    els.dropZone.classList.add("is-dragover");
  });
});
["dragleave", "drop"].forEach((type) => {
  els.dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    els.dropZone.classList.remove("is-dragover");
  });
});
els.dropZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files?.[0];
  if (file) acceptFile(file);
});
els.sourceText.addEventListener("input", () => {
  if (state.pendingFile) clearPendingFile({ silent: true });
  state.current = null;
  scheduleDraftSave();
});
els.docTitleInput.addEventListener("input", () => {
  state.current = null;
  scheduleDraftSave();
});
els.autosaveToggle.addEventListener("change", () => {
  state.prefs.autosave = els.autosaveToggle.checked;
  savePrefs();
  if (!state.prefs.autosave) {
    clearDraftStorage();
    setSaveNote("自動保存已關閉，草稿已清除。", false);
    setInputStatus("已關閉自動保存草稿。");
  } else {
    setSaveNote("草稿只存在此瀏覽器，不會上傳。", false);
    persistDraft(els.readerView.hidden ? "input" : "reader");
  }
});
els.clearDraftBtn.addEventListener("click", () => {
  clearDraftStorage();
  setSaveNote("已清除此瀏覽器中的草稿。", false);
  setInputStatus("已清除此瀏覽器中的草稿。");
});
els.editBtn.addEventListener("click", () => {
  const current = state.current;
  if (current && current.raw != null) {
    els.docTitleInput.value = current.inputTitle ?? "";
    els.sourceText.value = current.raw;
    clearPendingFile({ silent: true });
  }
  showInputView({ focus: true });
  setInputStatus("");
  persistDraft("input");
});
els.decBtn.addEventListener("click", () => {
  state.prefs.fs = Math.max(FS_MIN, state.prefs.fs - 1);
  applyPrefs();
  savePrefs();
});
els.incBtn.addEventListener("click", () => {
  state.prefs.fs = Math.min(FS_MAX, state.prefs.fs + 1);
  applyPrefs();
  savePrefs();
});
document.querySelectorAll("[data-t]").forEach((button) => {
  button.addEventListener("click", () => {
    state.prefs.theme = button.dataset.t;
    applyPrefs();
    savePrefs();
  });
});
document.querySelectorAll("[data-f]").forEach((button) => {
  button.addEventListener("click", () => {
    state.prefs.font = button.dataset.f;
    applyPrefs();
    savePrefs();
  });
});
els.tocToggle.addEventListener("click", toggleToc);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.tocPanel.hidden) closeToc();
});
window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);

applyPrefs();
if (!state.prefs.autosave) setSaveNote("自動保存已關閉。", false);
const restored = restoreDraft();
if (!restored) {
  showInputView();
  setInputStatus("");
}
updateProgress();
