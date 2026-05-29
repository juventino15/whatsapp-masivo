import { useState, useRef, useCallback, useEffect } from "react";
import * as XLSX from "xlsx";

// ─── PALETA ───────────────────────────────────────────────────────────────────
const G = {
  bg: "#080c0a",
  surface: "#0e1410",
  card: "#131a15",
  border: "#1c2b1f",
  accent: "#25d366",
  accentDim: "#1a9e4a",
  accentGlow: "rgba(37,211,102,0.12)",
  text: "#e2f0e6",
  muted: "#5a7a62",
  danger: "#ff5252",
  warn: "#ffb74d",
  info: "#64b5f6",
};

// ─── META PRICING (Mexico, per-message, desde Jul 2025) ───────────────────────
// Fuente: Meta Developers Docs + engagelab.com/blog/whatsapp-business-api-pricing (May 2026)
// marketing: $0.0305 USD/msg | utility: ~$0.0034 USD/msg | free-form (dentro de ventana 24h): $0.00
const META_PRICES = {
  marketing:       0.0305,   // Plantilla de marketing — MX
  utility:         0.0034,   // Plantilla de utilidad — MX (North America tier)
  authentication:  0.0034,   // Autenticación — MX
  freeform:        0.0000,   // Mensaje libre dentro ventana 24 h
};

// ─── PERSISTENT STORAGE (localStorage) ───────────────────────────────────────
const STORAGE_KEY = "wapp_masivo_v2";
const HISTORY_KEY = "wapp_masivo_history_v2";
const CONFIG_KEY  = "wapp_masivo_config_v2";

function loadState(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveState(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@300;400;500&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${G.bg}; color: ${G.text}; font-family: 'Syne', sans-serif; }
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: ${G.surface}; }
  ::-webkit-scrollbar-thumb { background: ${G.border}; border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: ${G.accentDim}; }

  .app { min-height: 100vh; display: flex; flex-direction: column; }

  /* ── Header ── */
  .header {
    padding: 16px 28px; border-bottom: 1px solid ${G.border};
    display: flex; align-items: center; gap: 12px;
    background: ${G.surface}; position: sticky; top: 0; z-index: 200;
    backdrop-filter: blur(8px);
  }
  .header-icon {
    width: 38px; height: 38px; border-radius: 10px;
    background: linear-gradient(135deg,${G.accentDim},${G.accent});
    display: flex; align-items: center; justify-content: center;
    font-size: 18px; flex-shrink: 0;
    box-shadow: 0 0 24px rgba(37,211,102,0.35);
  }
  .header h1 { font-size: 17px; font-weight: 800; letter-spacing: -0.4px; }
  .header p  { font-size: 11px; color: ${G.muted}; font-family: 'DM Mono', monospace; }
  .header-badge {
    margin-left: auto; padding: 4px 12px;
    background: ${G.accentGlow}; border: 1px solid ${G.accentDim};
    border-radius: 20px; font-size: 11px; color: ${G.accent};
    font-family: 'DM Mono', monospace; white-space: nowrap;
  }

  /* ── Tabs ── */
  .tabs-bar {
    padding: 0 28px; background: ${G.surface};
    border-bottom: 1px solid ${G.border}; display: flex; gap: 0;
  }
  .tab {
    padding: 11px 16px; font-size: 12px; font-weight: 700;
    cursor: pointer; border-bottom: 2px solid transparent; color: ${G.muted};
    transition: all 0.18s; margin-bottom: -1px; white-space: nowrap;
    letter-spacing: 0.2px;
  }
  .tab.active { color: ${G.accent}; border-color: ${G.accent}; }
  .tab:hover:not(.active) { color: ${G.text}; }

  /* ── Layout ── */
  .content { padding: 24px 28px; max-width: 1000px; margin: 0 auto; width: 100%; }

  /* ── Section label ── */
  .section-label {
    font-size: 10px; font-family: 'DM Mono', monospace;
    color: ${G.accent}; letter-spacing: 2.5px; text-transform: uppercase;
    margin-bottom: 14px; display: flex; align-items: center; gap: 10px;
  }
  .section-label::after { content: ''; flex: 1; height: 1px; background: ${G.border}; }

  /* ── Card ── */
  .card {
    background: ${G.card}; border: 1px solid ${G.border};
    border-radius: 12px; padding: 18px; margin-bottom: 16px;
  }
  .card-title { font-size: 12px; font-weight: 600; margin-bottom: 12px; color: ${G.muted}; letter-spacing: 0.3px; }

  /* ── Inputs ── */
  input, textarea, select {
    width: 100%; background: ${G.surface}; border: 1px solid ${G.border};
    border-radius: 8px; padding: 9px 13px;
    color: ${G.text}; font-family: 'DM Mono', monospace; font-size: 12px;
    outline: none; transition: border-color 0.18s, box-shadow 0.18s;
  }
  input:focus, textarea:focus, select:focus {
    border-color: ${G.accent}; box-shadow: 0 0 0 3px ${G.accentGlow};
  }
  textarea { resize: vertical; min-height: 90px; line-height: 1.5; }
  label { display: block; font-size: 11px; color: ${G.muted}; margin-bottom: 5px; }

  /* ── Dropzone ── */
  .dropzone {
    border: 2px dashed ${G.border}; border-radius: 12px;
    padding: 36px 24px; text-align: center; cursor: pointer;
    transition: all 0.2s; position: relative;
  }
  .dropzone:hover, .dropzone.drag {
    border-color: ${G.accent}; background: ${G.accentGlow};
  }
  .dropzone-icon { font-size: 36px; margin-bottom: 10px; }
  .dropzone-sub { font-size: 12px; color: ${G.muted}; margin-top: 4px; }
  .dropzone input[type=file] { display: none; }

  /* ── Table ── */
  .table-wrap {
    overflow: auto; border-radius: 10px;
    border: 1px solid ${G.border}; margin-top: 12px;
    max-height: 260px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th {
    background: ${G.surface}; padding: 9px 13px; text-align: left;
    font-family: 'DM Mono', monospace; color: ${G.accent};
    font-size: 10px; letter-spacing: 1.5px; position: sticky; top: 0; z-index: 10;
  }
  td { padding: 8px 13px; border-top: 1px solid ${G.border}; }
  tr:hover td { background: rgba(37,211,102,0.03); }
  .badge {
    display: inline-flex; align-items: center; gap: 3px;
    padding: 2px 8px; border-radius: 20px; font-size: 10px;
    font-family: 'DM Mono', monospace;
  }
  .badge-ok   { background: rgba(37,211,102,0.1);  color: ${G.accent}; }
  .badge-warn { background: rgba(255,183,77,0.12); color: ${G.warn};   }
  .badge-err  { background: rgba(255,82,82,0.12);  color: ${G.danger}; }
  .badge-info { background: rgba(100,181,246,0.1); color: ${G.info};   }

  /* ── Var chips ── */
  .var-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
  .var-chip {
    padding: 3px 10px; border-radius: 20px;
    background: ${G.accentGlow}; border: 1px solid ${G.accentDim};
    font-family: 'DM Mono', monospace; font-size: 11px; color: ${G.accent};
    cursor: pointer; transition: background 0.15s; user-select: none;
  }
  .var-chip:hover { background: rgba(37,211,102,0.22); }

  /* ── Message preview ── */
  .msg-preview {
    background: #172b1a; border: 1px solid #1e3e22;
    border-radius: 12px; padding: 14px 16px;
    font-size: 13px; line-height: 1.65; margin-top: 12px;
    min-height: 56px; white-space: pre-wrap;
    font-family: 'DM Mono', monospace; color: ${G.text};
  }
  .msg-preview em { color: ${G.accent}; font-style: normal; font-weight: 600; }

  /* ── Progress ── */
  .progress-wrap { background: ${G.border}; border-radius: 20px; height: 5px; overflow: hidden; margin: 10px 0; }
  .progress-bar  {
    height: 100%; background: linear-gradient(90deg,${G.accentDim},${G.accent});
    border-radius: 20px; transition: width 0.35s ease;
    box-shadow: 0 0 8px ${G.accentGlow};
  }

  /* ── Log ── */
  .log {
    background: ${G.surface}; border: 1px solid ${G.border};
    border-radius: 10px; padding: 12px; max-height: 240px; overflow-y: auto;
    font-family: 'DM Mono', monospace; font-size: 11px;
  }
  .log-line {
    padding: 3px 0; border-bottom: 1px solid rgba(31,46,34,0.5);
    display: flex; gap: 10px; align-items: flex-start;
  }
  .log-line:last-child { border: none; }
  .log-ts { color: ${G.muted}; flex-shrink: 0; font-size: 10px; padding-top: 1px; }

  /* ── Stats row ── */
  .stats { display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
  .stat {
    flex: 1; min-width: 80px;
    background: ${G.card}; border: 1px solid ${G.border};
    border-radius: 10px; padding: 14px 12px;
    display: flex; flex-direction: column; align-items: center; gap: 3px;
  }
  .stat-num { font-size: 20px; font-weight: 800; }
  .stat-lbl { font-size: 10px; color: ${G.muted}; font-family: 'DM Mono', monospace; text-align: center; }

  /* ── Checklist ── */
  .check-row {
    display: flex; gap: 10px; align-items: center;
    padding: 6px 0; border-bottom: 1px solid ${G.border};
    font-size: 12px;
  }
  .check-row:last-child { border: none; }

  /* ── Guide box ── */
  .guide-box {
    background: rgba(255,183,77,0.06); border: 1px solid rgba(255,183,77,0.2);
    border-radius: 10px; padding: 14px 16px; font-size: 12px;
    line-height: 1.75; color: #c4a86a;
  }
  .guide-box strong { color: ${G.warn}; }
  .guide-box ol { padding-left: 18px; margin-top: 8px; }
  .guide-box li { margin-bottom: 5px; }
  .guide-box a  { color: ${G.warn}; }

  /* ── Info box ── */
  .info-box {
    background: rgba(100,181,246,0.06); border: 1px solid rgba(100,181,246,0.2);
    border-radius: 10px; padding: 14px 16px; font-size: 12px;
    line-height: 1.7; color: #8fc8f0; margin-bottom: 16px;
  }
  .info-box strong { color: ${G.info}; }

  /* ── Cost box ── */
  .cost-box {
    background: rgba(37,211,102,0.05); border: 1px solid rgba(37,211,102,0.2);
    border-radius: 10px; padding: 14px 16px; font-size: 12px;
    line-height: 1.7; font-family: 'DM Mono', monospace; margin-top: 12px;
  }
  .cost-box .cost-title { color: ${G.accent}; font-weight: 600; margin-bottom: 8px; font-size: 11px; letter-spacing: 1px; }
  .cost-row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px solid rgba(31,46,34,0.4); font-size: 11px; }
  .cost-row:last-child { border: none; font-weight: 700; color: ${G.accent}; font-size: 12px; }
  .cost-zero { color: ${G.muted}; }

  /* ── History ── */
  .history-item {
    background: ${G.card}; border: 1px solid ${G.border};
    border-radius: 10px; padding: 14px 16px; margin-bottom: 10px;
    cursor: pointer; transition: border-color 0.18s;
  }
  .history-item:hover { border-color: ${G.accentDim}; }
  .history-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
  .history-detail { display: none; }
  .history-detail.open { display: block; }
  .history-meta { font-family: 'DM Mono', monospace; font-size: 11px; color: ${G.muted}; }

  /* ── Img preview ── */
  .img-preview { width: 100%; max-height: 150px; object-fit: cover; border-radius: 8px; margin-top: 10px; border: 1px solid ${G.border}; }

  /* ── Buttons ── */
  .btn {
    padding: 9px 20px; border-radius: 8px; border: none;
    font-family: 'Syne', sans-serif; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.18s; letter-spacing: 0.2px;
    display: inline-flex; align-items: center; gap: 7px; white-space: nowrap;
  }
  .btn-primary {
    background: ${G.accent}; color: #000;
    box-shadow: 0 0 18px rgba(37,211,102,0.25);
  }
  .btn-primary:hover:not(:disabled) { background: #30f070; box-shadow: 0 0 28px rgba(37,211,102,0.45); transform: translateY(-1px); }
  .btn-primary:disabled { opacity: 0.38; cursor: not-allowed; transform: none; }
  .btn-ghost  { background: transparent; color: ${G.muted}; border: 1px solid ${G.border}; }
  .btn-ghost:hover { border-color: ${G.accent}; color: ${G.accent}; }
  .btn-danger { background: rgba(255,82,82,0.1); color: ${G.danger}; border: 1px solid rgba(255,82,82,0.3); }
  .btn-warn   { background: rgba(255,183,77,0.1); color: ${G.warn};   border: 1px solid rgba(255,183,77,0.3); }

  /* ── Row / grid utils ── */
  .row { display: flex; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
  .row > * { flex: 1; min-width: 140px; }
  .flex-end { justify-content: flex-end; }
  .gap-8 { gap: 8px; }
  .mt-8 { margin-top: 8px; }
  .mt-12 { margin-top: 12px; }
  .text-muted { font-size: 11px; color: ${G.muted}; font-family: 'DM Mono', monospace; }
  .text-accent { color: ${G.accent}; }

  /* ── Price table ── */
  .price-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-top: 12px; }
  .price-card {
    background: ${G.surface}; border: 1px solid ${G.border};
    border-radius: 10px; padding: 14px; text-align: center;
  }
  .price-amount { font-size: 18px; font-weight: 800; color: ${G.accent}; font-family: 'DM Mono', monospace; }
  .price-label  { font-size: 10px; color: ${G.muted}; margin-top: 4px; letter-spacing: 0.5px; }
  .price-note   { font-size: 10px; color: ${G.warn};  margin-top: 3px; }

  /* ── Mobile ── */
  @media(max-width: 700px) {
    .content  { padding: 16px 14px; }
    .header   { padding: 12px 14px; }
    .tabs-bar { padding: 0 14px; overflow-x: auto; }
    .price-grid { grid-template-columns: 1fr 1fr; }
    .stats { gap: 6px; }
  }
`;

// ─── UTILS ────────────────────────────────────────────────────────────────────
const now = () => new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateStr = () => new Date().toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
const usd = (n) => `$${n.toFixed(4)}`;
const usdShort = (n) => `$${n.toFixed(2)}`;

function renderMsg(template, row) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => row[key] ?? `{{${key}}}`);
}
function previewMsg(template, cols) {
  if (!cols.length) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    cols.includes(key) ? `<em>{{${key}}}</em>` : `{{${key}}}`
  );
}
function calcCost(msgType, count) {
  const rate = META_PRICES[msgType] ?? 0;
  return rate * count;
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function WhatsAppMasivo() {
  // ── Config (persistida) ──
  const [token,        setToken]        = useState(() => loadState(CONFIG_KEY, {}).token        || "");
  const [phoneId,      setPhoneId]      = useState(() => loadState(CONFIG_KEY, {}).phoneId      || "");
  const [templateName, setTemplateName] = useState(() => loadState(CONFIG_KEY, {}).templateName || "");
  const [msgType,      setMsgType]      = useState(() => loadState(CONFIG_KEY, {}).msgType      || "marketing");

  // ── Tabs ──
  const [tab, setTab] = useState("config");

  // ── Data ──
  const [rows,     setRows]     = useState([]);
  const [cols,     setCols]     = useState([]);
  const [phoneCol, setPhoneCol] = useState("");
  const [fileName, setFileName] = useState("");
  const [drag,     setDrag]     = useState(false);

  // ── Message ──
  const [msgTemplate, setMsgTemplate] = useState("Hola {{nombre}}, te contactamos de Dalton Seminuevos sobre el {{modelo}} que te interesó. Precio: ${{precio}} MXN 🚗");
  const [useImage,    setUseImage]    = useState(false);
  const [imageUrl,    setImageUrl]    = useState("");
  const [imgPreview,  setImgPreview]  = useState(null);

  // ── Send state ──
  const [sending,  setSending]  = useState(false);
  const [paused,   setPaused]   = useState(false);
  const [log,      setLog]      = useState([]);
  const [progress, setProgress] = useState(0);
  const [stats,    setStats]    = useState({ sent: 0, failed: 0, total: 0, cost: 0 });

  // ── History (persistida) ──
  const [history,     setHistory]     = useState(() => loadState(HISTORY_KEY, []));
  const [expandedHist, setExpandedHist] = useState(null);

  // ── Refs ──
  const abortRef    = useRef(false);
  const pauseRef    = useRef(false);
  const fileRef     = useRef();
  const imgRef      = useRef();
  const textareaRef = useRef();

  // ── Persist config on change ──
  useEffect(() => {
    saveState(CONFIG_KEY, { token, phoneId, templateName, msgType });
  }, [token, phoneId, templateName, msgType]);

  // ── Persist history on change ──
  useEffect(() => {
    saveState(HISTORY_KEY, history);
  }, [history]);

  // ── Excel load ──
  const loadExcel = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const wb   = XLSX.read(e.target.result, { type: "binary" });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { defval: "" });
      if (!data.length) return addLog("El archivo está vacío", "err");
      const keys = Object.keys(data[0]);
      setCols(keys);
      setRows(data);
      setFileName(file.name);
      const pCol = keys.find(k => /tel|phone|cel|num|whats|movil|móvil/i.test(k)) || keys[0];
      setPhoneCol(pCol);
      addLog(`✅ ${data.length} contactos cargados de "${file.name}"`, "ok");
    };
    reader.readAsBinaryString(file);
  };

  const onDrop = (e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) loadExcel(f); };
  const onFileChange = (e) => { if (e.target.files[0]) loadExcel(e.target.files[0]); };

  const onImageFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setImgPreview(URL.createObjectURL(f));
  };

  // ── Log ──
  const addLog = (msg, type = "info") =>
    setLog(prev => [{ msg, type, ts: now() }, ...prev.slice(0, 299)]);

  // ── Insert variable ──
  const insertVar = (varName) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const s = ta.selectionStart, e = ta.selectionEnd;
    const insert = `{{${varName}}}`;
    const newVal = msgTemplate.slice(0, s) + insert + msgTemplate.slice(e);
    setMsgTemplate(newVal);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(s + insert.length, s + insert.length); }, 0);
  };

  // ── Send ──
  const sendMessages = async () => {
    if (!token)   return addLog("⚠️ Configura el Access Token primero", "err");
    if (!phoneId) return addLog("⚠️ Configura el Phone Number ID primero", "err");
    if (!rows.length) return addLog("⚠️ Carga una base de datos primero", "err");
    if (!phoneCol)    return addLog("⚠️ Selecciona la columna de teléfono", "err");

    setSending(true);
    abortRef.current  = false;
    pauseRef.current  = false;
    const total = rows.length;
    setStats({ sent: 0, failed: 0, total, cost: 0 });
    setProgress(0);
    addLog(`🚀 Iniciando envío a ${total} contactos…`, "info");

    let sent = 0, failed = 0, totalCost = 0;
    const sessionLog = [];
    const startTime  = new Date().toISOString();

    for (let i = 0; i < rows.length; i++) {
      if (abortRef.current) { addLog("🛑 Envío cancelado", "err"); break; }
      while (pauseRef.current) await new Promise(r => setTimeout(r, 300));

      const row   = rows[i];
      const phone = String(row[phoneCol] || "").replace(/\D/g, "");
      if (!phone) {
        const entry = { phone: "—", name: row[cols[0]] || `fila ${i+1}`, status: "skip", msg: "Sin número" };
        sessionLog.push(entry);
        addLog(`⚠️ Fila ${i+1}: sin número, saltada`, "warn");
        failed++;
        continue;
      }

      const msgText = renderMsg(msgTemplate, row);
      const isFreeform = !templateName;
      let body;

      if (templateName) {
        body = { messaging_product: "whatsapp", to: phone, type: "template",
                 template: { name: templateName, language: { code: "es_MX" } } };
      } else if (useImage && imageUrl && imageUrl.startsWith("http")) {
        body = { messaging_product: "whatsapp", to: phone, type: "image",
                 image: { link: imageUrl, caption: msgText } };
      } else {
        body = { messaging_product: "whatsapp", to: phone, type: "text",
                 text: { body: msgText } };
      }

      try {
        const res  = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        });
        const data = await res.json();

        if (res.ok && data.messages) {
          sent++;
          const msgCost = isFreeform ? 0 : META_PRICES[msgType] ?? 0;
          totalCost += msgCost;
          const entry = {
            phone, name: String(row[cols[0]] || ""), status: "ok",
            msg: "Enviado", cost: msgCost, msgId: data.messages[0]?.id,
          };
          sessionLog.push(entry);
          addLog(`✅ +${phone} (${row[cols[0]] || ""}) ${isFreeform ? "— gratis" : `— ${usd(msgCost)}`}`, "ok");
        } else {
          failed++;
          const errMsg = data?.error?.message || JSON.stringify(data);
          sessionLog.push({ phone, name: String(row[cols[0]] || ""), status: "err", msg: errMsg, cost: 0 });
          addLog(`❌ +${phone}: ${errMsg}`, "err");
        }
      } catch (err) {
        failed++;
        sessionLog.push({ phone, name: String(row[cols[0]] || ""), status: "err", msg: err.message, cost: 0 });
        addLog(`❌ +${phone}: ${err.message}`, "err");
      }

      const newStats = { sent, failed, total, cost: totalCost };
      setStats(newStats);
      setProgress(Math.round(((i + 1) / total) * 100));

      if (i < rows.length - 1) await new Promise(r => setTimeout(r, 620));
    }

    addLog(`🏁 Finalizado: ${sent} enviados, ${failed} fallidos — Costo total: ${usdShort(totalCost)} USD`, "info");
    setSending(false);
    setPaused(false);

    // ── Save to history ──
    const histEntry = {
      id:        Date.now(),
      date:      dateStr(),
      startTime,
      fileName,
      msgType:   templateName ? msgType : "freeform",
      template:  msgTemplate,
      total,
      sent,
      failed,
      cost:      totalCost,
      log:       sessionLog,
    };
    setHistory(prev => [histEntry, ...prev].slice(0, 100));
  };

  const togglePause = () => {
    pauseRef.current = !pauseRef.current;
    setPaused(pauseRef.current);
    addLog(pauseRef.current ? "⏸ Pausado" : "▶️ Reanudado", "info");
  };
  const cancelSend = () => { abortRef.current = true; pauseRef.current = false; setPaused(false); };
  const clearData  = () => { setRows([]); setCols([]); setPhoneCol(""); setFileName(""); };

  const previewHtml = () => previewMsg(msgTemplate, cols)
    .replace(/\n/g, "<br>")
    .replace(/<em>/g, `<em style="color:${G.accent};font-style:normal;font-weight:600;">`);

  // ── Estimated cost preview ──
  const estCost = !templateName ? 0 : calcCost(msgType, rows.length);
  const estRate = !templateName ? 0 : (META_PRICES[msgType] ?? 0);

  // ── Total history cost ──
  const histTotal = history.reduce((a, h) => a + (h.cost || 0), 0);
  const histMsgs  = history.reduce((a, h) => a + (h.sent || 0), 0);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{css}</style>
      <div className="app">

        {/* ── HEADER ── */}
        <div className="header">
          <div className="header-icon">💬</div>
          <div>
            <h1>WhatsApp Masivo</h1>
            <p>Meta Cloud API · Dalton Seminuevos</p>
          </div>
          <div className="header-badge">
            {rows.length > 0 ? `${rows.length} contactos` : "Sin datos cargados"}
          </div>
        </div>

        {/* ── TABS ── */}
        <div className="tabs-bar">
          {[
            { id: "config",   label: "⚙️ Config"      },
            { id: "data",     label: "📊 Contactos"   },
            { id: "compose",  label: "✏️ Mensaje"     },
            { id: "send",     label: "🚀 Enviar"      },
            { id: "history",  label: "📜 Historial"   },
            { id: "costs",    label: "💰 Costos"      },
          ].map(t => (
            <div key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
            </div>
          ))}
        </div>

        <div className="content">

          {/* ════════════════════════ CONFIG ════════════════════════ */}
          {tab === "config" && (
            <div>
              <div className="section-label">Credenciales Meta (se guardan automáticamente)</div>

              <div className="card">
                <div className="row">
                  <div>
                    <label>Access Token (permanente)</label>
                    <input type="password" placeholder="EAAxxxxx…" value={token} onChange={e => setToken(e.target.value)} />
                  </div>
                  <div>
                    <label>Phone Number ID</label>
                    <input placeholder="1234567890" value={phoneId} onChange={e => setPhoneId(e.target.value)} />
                  </div>
                </div>
                <div style={{ marginTop: 10 }}>
                  <label>Nombre de Plantilla (vacío = mensaje libre dentro de ventana 24 h)</label>
                  <input placeholder="ej: cotizacion_auto" value={templateName} onChange={e => setTemplateName(e.target.value)} />
                </div>
                {templateName && (
                  <div style={{ marginTop: 10 }}>
                    <label>Tipo de plantilla (para cálculo de costos)</label>
                    <select value={msgType} onChange={e => setMsgType(e.target.value)}>
                      <option value="marketing">Marketing — $0.0305 USD/msg (MX)</option>
                      <option value="utility">Utilidad — $0.0034 USD/msg (MX)</option>
                      <option value="authentication">Autenticación — $0.0034 USD/msg (MX)</option>
                    </select>
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: token && phoneId ? G.accent : G.muted, display: "inline-block" }} />
                  <span className="text-muted" style={{ color: token && phoneId ? G.accent : G.muted }}>
                    {token && phoneId ? "✓ Credenciales guardadas" : "Faltan credenciales"}
                  </span>
                  {!templateName && <span className="badge badge-info" style={{ marginLeft: "auto" }}>Modo free-form · $0.00 USD</span>}
                  {templateName  && <span className="badge badge-warn" style={{ marginLeft: "auto" }}>Plantilla · {usd(META_PRICES[msgType])} USD/msg</span>}
                </div>
              </div>

              <div className="guide-box">
                <strong>📋 Configuración Meta — paso a paso para usar tu número existente</strong>
                <ol>
                  <li>Entra a <strong>developers.facebook.com</strong> → <strong>Mis Apps</strong>.</li>
                  <li>Selecciona tu app existente (o crea una nueva tipo <em>Negocios → WhatsApp</em>).</li>
                  <li>Ve a <strong>WhatsApp → Configuración de API</strong>.</li>
                  <li><strong>Número existente:</strong> en "Números de teléfono" haz clic en <em>"Agregar número de teléfono"</em> → ingresa tu número → verifica con el código de 6 dígitos que llegará al número (SMS o llamada).</li>
                  <li>Una vez verificado, ese número aparece como <em>Connected</em>. Copia su <strong>Phone Number ID</strong>.</li>
                  <li>Para el token permanente: en <strong>Meta Business Suite</strong> → Configuración → <em>Usuarios del sistema</em> → crea un usuario, asígnale rol de Administrador, genera un token con permiso <code>whatsapp_business_messaging</code> sin expiración.</li>
                  <li>Si el número anteriormente era de un bot, asegúrate de que <strong>no esté ligado a la app de WhatsApp Business</strong> en tu teléfono — debe estar <em>solo</em> en Meta API (no puedes usar ambos al mismo tiempo en el mismo número).</li>
                  <li>Para envíos fuera de ventana 24 h: crea plantillas en <strong>WhatsApp Manager → Plantillas de mensaje</strong>. La categoría determina el precio.</li>
                  <li>Pega el Token y el Phone Number ID arriba. Se guardan automáticamente.</li>
                </ol>
              </div>
            </div>
          )}

          {/* ════════════════════════ DATA ════════════════════════ */}
          {tab === "data" && (
            <div>
              <div className="section-label">Cargar Contactos</div>
              <div
                className={`dropzone ${drag ? "drag" : ""}`}
                onDragOver={e => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current.click()}
              >
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={onFileChange} />
                <div className="dropzone-icon">{fileName ? "📂" : "📎"}</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {fileName ? <><span className="text-accent">{fileName}</span> — {rows.length} filas</> : <><strong>Arrastra tu Excel / CSV</strong> o haz clic para elegir</>}
                </div>
                <div className="dropzone-sub">Columnas recomendadas: nombre, telefono, modelo, precio…</div>
                {fileName && <div className="dropzone-sub" style={{ marginTop: 4 }}>Haz clic para reemplazar</div>}
              </div>

              {cols.length > 0 && (
                <>
                  <div style={{ margin: "16px 0 10px" }}>
                    <label>Columna con el número de teléfono (con código de país, ej: 5213312345678)</label>
                    <select value={phoneCol} onChange={e => setPhoneCol(e.target.value)}>
                      {cols.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr><th>#</th>{cols.map(c => <th key={c}>{c}</th>)}</tr>
                      </thead>
                      <tbody>
                        {rows.slice(0, 50).map((r, i) => (
                          <tr key={i}>
                            <td className="text-muted">{i + 1}</td>
                            {cols.map(c => (
                              <td key={c} style={c === phoneCol ? { color: G.accent } : {}}>
                                {String(r[c]).slice(0, 40)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {rows.length > 50 && (
                    <div className="text-muted" style={{ marginTop: 6, textAlign: "center" }}>
                      Mostrando 50 de {rows.length} filas
                    </div>
                  )}
                  <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
                    <button className="btn btn-ghost" onClick={clearData}>🗑 Limpiar datos</button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ════════════════════════ COMPOSE ════════════════════════ */}
          {tab === "compose" && (
            <div>
              <div className="section-label">Redactar Mensaje</div>

              {cols.length > 0 && (
                <div className="card">
                  <div className="card-title">Variables disponibles — clic para insertar en el cursor</div>
                  <div className="var-chips">
                    {cols.map(c => (
                      <span key={c} className="var-chip" onClick={() => insertVar(c)}>{`{{${c}}}`}</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="card">
                <label>Texto del mensaje</label>
                <textarea
                  ref={textareaRef}
                  value={msgTemplate}
                  onChange={e => setMsgTemplate(e.target.value)}
                  rows={5}
                  placeholder="Hola {{nombre}}, sobre el {{modelo}}…"
                />
                {cols.length === 0 && (
                  <div className="text-muted" style={{ marginTop: 6 }}>
                    💡 Carga una base de datos para ver las variables disponibles
                  </div>
                )}
              </div>

              <div className="card">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                  <input type="checkbox" id="useImg" checked={useImage} onChange={e => setUseImage(e.target.checked)} style={{ width: "auto" }} />
                  <label htmlFor="useImg" style={{ margin: 0, cursor: "pointer" }}>Adjuntar imagen</label>
                </div>
                {useImage && (
                  <>
                    <label>URL pública de la imagen (https://…)</label>
                    <input placeholder="https://dalton.com.mx/imagen.jpg" value={imageUrl} onChange={e => setImageUrl(e.target.value)} />
                    <div className="text-muted" style={{ marginTop: 6 }}>La imagen debe estar en un servidor público. Puedes usar Cloudinary, tu propio sitio o Google Drive (link directo).</div>
                    <div style={{ marginTop: 10 }}>
                      <input ref={imgRef} type="file" accept="image/*" onChange={onImageFile} style={{ display: "none" }} />
                      <button className="btn btn-ghost" onClick={() => imgRef.current.click()}>📎 Previsualizar imagen local</button>
                    </div>
                    {imgPreview && <img src={imgPreview} className="img-preview" alt="preview" />}
                  </>
                )}
              </div>

              <div className="section-label">Vista Previa</div>
              <div className="msg-preview" dangerouslySetInnerHTML={{ __html: previewHtml() }} />
              {rows.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="text-muted" style={{ marginBottom: 6 }}>Con datos reales del primer contacto:</div>
                  <div className="msg-preview" style={{ background: "#142014" }}>{renderMsg(msgTemplate, rows[0])}</div>
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════ SEND ════════════════════════ */}
          {tab === "send" && (
            <div>
              <div className="stats">
                {[
                  { num: stats.total || rows.length, lbl: "Total",    color: G.text    },
                  { num: stats.sent,                  lbl: "Enviados", color: G.accent  },
                  { num: stats.failed,                lbl: "Fallidos", color: G.danger  },
                  { num: `${progress}%`,              lbl: "Progreso", color: G.accent  },
                  { num: usdShort(stats.cost),        lbl: "Costo USD",color: G.warn    },
                ].map((s, i) => (
                  <div key={i} className="stat">
                    <div className="stat-num" style={{ color: s.color }}>{s.num}</div>
                    <div className="stat-lbl">{s.lbl}</div>
                  </div>
                ))}
              </div>

              <div className="progress-wrap">
                <div className="progress-bar" style={{ width: `${progress}%` }} />
              </div>

              {/* Estimado de costo */}
              {rows.length > 0 && (
                <div className="cost-box" style={{ marginBottom: 16 }}>
                  <div className="cost-title">ESTIMADO DE COSTO — {rows.length} mensajes a México</div>
                  <div className="cost-row">
                    <span>Tipo</span>
                    <span>{templateName ? `Plantilla ${msgType}` : "Free-form (dentro de ventana 24h)"}</span>
                  </div>
                  <div className="cost-row">
                    <span>Tarifa por mensaje</span>
                    <span className={estRate === 0 ? "cost-zero" : ""}>{estRate === 0 ? "Gratis" : usd(estRate)}</span>
                  </div>
                  <div className="cost-row">
                    <span>Contactos × tarifa</span>
                    <span>{rows.length} × {estRate === 0 ? "$0.0000" : usd(estRate)}</span>
                  </div>
                  <div className="cost-row">
                    <span>Total estimado</span>
                    <span>{usdShort(estCost)} USD</span>
                  </div>
                </div>
              )}

              {/* Checklist */}
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-title">Checklist antes de enviar</div>
                {[
                  { ok: !!token,             label: "Access Token configurado"                          },
                  { ok: !!phoneId,           label: "Phone Number ID configurado"                       },
                  { ok: rows.length > 0,     label: `Base de datos cargada (${rows.length} contactos)` },
                  { ok: !!phoneCol,          label: `Columna de teléfono: ${phoneCol || "no seleccionada"}` },
                  { ok: msgTemplate.length > 5, label: "Mensaje redactado"                             },
                ].map((c, i) => (
                  <div key={i} className="check-row">
                    <span style={{ color: c.ok ? G.accent : G.danger, fontSize: 15 }}>{c.ok ? "✓" : "✗"}</span>
                    <span style={{ color: c.ok ? G.text : G.muted }}>{c.label}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
                {!sending ? (
                  <button className="btn btn-primary" onClick={sendMessages}
                    disabled={!token || !phoneId || !rows.length || !phoneCol}>
                    🚀 Iniciar Envío
                  </button>
                ) : (
                  <>
                    <button className="btn btn-ghost" onClick={togglePause}>{paused ? "▶️ Reanudar" : "⏸ Pausar"}</button>
                    <button className="btn btn-danger" onClick={cancelSend}>🛑 Cancelar</button>
                  </>
                )}
                {log.length > 0 && !sending && (
                  <button className="btn btn-ghost" onClick={() => setLog([])}>🗑 Limpiar log</button>
                )}
              </div>

              <div className="section-label">Log de actividad</div>
              <div className="log">
                {log.length === 0
                  ? <div className="text-muted" style={{ padding: "6px 0" }}>El log aparecerá aquí cuando inicies el envío…</div>
                  : log.map((l, i) => (
                    <div key={i} className="log-line">
                      <span className="log-ts">{l.ts}</span>
                      <span style={{ color: l.type === "ok" ? G.accent : l.type === "err" ? G.danger : l.type === "warn" ? G.warn : G.info }}>
                        {l.msg}
                      </span>
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {/* ════════════════════════ HISTORY ════════════════════════ */}
          {tab === "history" && (
            <div>
              <div className="section-label">Historial de Envíos</div>

              {/* Totales acumulados */}
              <div className="stats" style={{ marginBottom: 20 }}>
                <div className="stat">
                  <div className="stat-num">{history.length}</div>
                  <div className="stat-lbl">Campañas</div>
                </div>
                <div className="stat">
                  <div className="stat-num" style={{ color: G.accent }}>{histMsgs.toLocaleString()}</div>
                  <div className="stat-lbl">Msgs enviados</div>
                </div>
                <div className="stat">
                  <div className="stat-num" style={{ color: G.warn }}>{usdShort(histTotal)}</div>
                  <div className="stat-lbl">Gasto total USD</div>
                </div>
              </div>

              {history.length === 0 ? (
                <div className="info-box">
                  <strong>Sin historial aún.</strong><br />
                  Cada vez que completes un envío aparecerá aquí con el detalle completo, incluyendo el costo por mensaje.
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
                    <button className="btn btn-danger" onClick={() => { if (window.confirm("¿Borrar todo el historial?")) setHistory([]); }}>
                      🗑 Limpiar historial
                    </button>
                  </div>
                  {history.map((h) => (
                    <div key={h.id} className="history-item" onClick={() => setExpandedHist(expandedHist === h.id ? null : h.id)}>
                      <div className="history-header">
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{h.date}</span>
                        <span className="badge badge-info">{h.fileName || "sin archivo"}</span>
                        <span className="badge badge-ok">{h.sent} enviados</span>
                        {h.failed > 0 && <span className="badge badge-err">{h.failed} fallidos</span>}
                        <span className="badge badge-warn" style={{ marginLeft: "auto" }}>{usdShort(h.cost || 0)} USD</span>
                        <span className="text-muted">{expandedHist === h.id ? "▲" : "▼"}</span>
                      </div>

                      <div className="history-meta">
                        {h.total} contactos · Tipo: {h.msgType} · {usd(h.cost / (h.sent || 1))} USD/msg
                      </div>

                      <div className={`history-detail ${expandedHist === h.id ? "open" : ""}`}>
                        <div style={{ marginTop: 12, marginBottom: 8, fontSize: 11, color: G.muted }}>Plantilla usada:</div>
                        <div className="msg-preview" style={{ marginTop: 0, fontSize: 12 }}>{h.template}</div>

                        {h.log && h.log.length > 0 && (
                          <>
                            <div style={{ margin: "12px 0 8px", fontSize: 11, color: G.muted }}>Detalle por contacto (primeros 100):</div>
                            <div className="table-wrap" style={{ maxHeight: 220 }}>
                              <table>
                                <thead>
                                  <tr>
                                    <th>Teléfono</th>
                                    <th>Nombre</th>
                                    <th>Estado</th>
                                    <th>Costo</th>
                                    <th>Detalle</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {h.log.slice(0, 100).map((l, i) => (
                                    <tr key={i}>
                                      <td className="text-muted">{l.phone}</td>
                                      <td>{l.name}</td>
                                      <td>
                                        <span className={`badge ${l.status === "ok" ? "badge-ok" : l.status === "skip" ? "badge-warn" : "badge-err"}`}>
                                          {l.status === "ok" ? "✓" : l.status === "skip" ? "⚠" : "✗"}
                                        </span>
                                      </td>
                                      <td className="text-muted">{l.cost > 0 ? usd(l.cost) : "—"}</td>
                                      <td className="text-muted">{l.msg}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </>
                        )}

                        {/* Cost summary per campaign */}
                        <div className="cost-box" style={{ marginTop: 12 }}>
                          <div className="cost-title">RESUMEN DE COSTO — CAMPAÑA</div>
                          <div className="cost-row"><span>Mensajes enviados</span><span>{h.sent}</span></div>
                          <div className="cost-row"><span>Tipo de mensaje</span><span>{h.msgType}</span></div>
                          <div className="cost-row"><span>Tarifa por mensaje</span><span>{usd(h.cost / (h.sent || 1))} USD</span></div>
                          <div className="cost-row"><span>Costo total</span><span>{usdShort(h.cost)} USD</span></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* ════════════════════════ COSTS ════════════════════════ */}
          {tab === "costs" && (
            <div>
              <div className="section-label">Tarifas Meta — México (vigentes 2026)</div>

              <div className="info-box">
                <strong>Nuevo modelo de precios (desde Jul 1, 2025):</strong> Meta cobró un precio por conversación de 24 h. Ahora cobra <strong>por mensaje entregado</strong>.
                Los mensajes libres (text/image) enviados <strong>dentro de la ventana de atención de 24 h</strong> son completamente <strong>gratis</strong>.
                Solo los <strong>mensajes de plantilla</strong> (template) tienen costo, según su categoría.
              </div>

              <div className="price-grid">
                <div className="price-card">
                  <div className="price-amount">$0.0305</div>
                  <div className="price-label">USD / MENSAJE</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8, color: G.warn }}>Marketing</div>
                  <div className="price-note">Promociones, ofertas, campañas</div>
                </div>
                <div className="price-card">
                  <div className="price-amount">$0.0034</div>
                  <div className="price-label">USD / MENSAJE</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8, color: G.accent }}>Utilidad</div>
                  <div className="price-note">Confirmaciones, seguimiento</div>
                </div>
                <div className="price-card">
                  <div className="price-amount">$0.0034</div>
                  <div className="price-label">USD / MENSAJE</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8, color: G.info }}>Autenticación</div>
                  <div className="price-note">OTP, verificación</div>
                </div>
                <div className="price-card">
                  <div className="price-amount" style={{ color: G.text }}>$0.0000</div>
                  <div className="price-label">USD / MENSAJE</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8, color: G.muted }}>Free-form</div>
                  <div className="price-note">Dentro de ventana 24 h</div>
                </div>
                <div className="price-card">
                  <div className="price-amount" style={{ color: G.text }}>$0.0000</div>
                  <div className="price-label">DURANTE 72 H</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8, color: G.muted }}>Click-to-WA Ad</div>
                  <div className="price-note">Ventana gratuita extendida</div>
                </div>
              </div>

              {/* Calculadora rápida */}
              <div className="section-label" style={{ marginTop: 24 }}>Calculadora rápida</div>
              <div className="card">
                <div className="card-title">Estima tu costo antes de enviar</div>
                {[
                  { label: "100 mensajes marketing",    count: 100,  type: "marketing"       },
                  { label: "500 mensajes marketing",    count: 500,  type: "marketing"       },
                  { label: "1,000 mensajes marketing",  count: 1000, type: "marketing"       },
                  { label: "100 mensajes utilidad",     count: 100,  type: "utility"         },
                  { label: "1,000 mensajes utilidad",   count: 1000, type: "utility"         },
                  { label: "5,000 mensajes utilidad",   count: 5000, type: "utility"         },
                ].map((r, i) => (
                  <div key={i} className="cost-row">
                    <span>{r.label}</span>
                    <span style={{ color: G.accent }}>{usdShort(calcCost(r.type, r.count))} USD</span>
                  </div>
                ))}
              </div>

              <div className="guide-box" style={{ marginTop: 4 }}>
                <strong>💡 Tips para reducir costos</strong>
                <ol>
                  <li>Usa mensajes <strong>free-form</strong> cuando el cliente te haya escrito en las últimas 24 horas — son completamente gratis.</li>
                  <li>Si necesitas plantillas, clasifícalas como <strong>Utilidad</strong> en lugar de Marketing cuando sea posible (costo 9× menor).</li>
                  <li>Las campañas de <strong>Click-to-WhatsApp</strong> desde Facebook/Instagram abren una ventana gratuita de <strong>72 horas</strong>.</li>
                  <li>Meta ofrece descuentos por volumen en Utilidad y Autenticación a partir de ciertos umbrales mensuales.</li>
                  <li>Fuente oficial: <strong>developers.facebook.com/documentation/business-messaging/whatsapp/pricing</strong></li>
                </ol>
              </div>

              {/* Resumen acumulado */}
              {history.length > 0 && (
                <>
                  <div className="section-label" style={{ marginTop: 24 }}>Tu gasto histórico acumulado</div>
                  <div className="cost-box">
                    <div className="cost-title">RESUMEN GLOBAL</div>
                    <div className="cost-row"><span>Campañas realizadas</span><span>{history.length}</span></div>
                    <div className="cost-row"><span>Mensajes enviados</span><span>{histMsgs.toLocaleString()}</span></div>
                    <div className="cost-row"><span>Costo total acumulado</span><span>{usdShort(histTotal)} USD</span></div>
                    <div className="cost-row">
                      <span>Costo promedio/campaña</span>
                      <span>{usdShort(histTotal / (history.length || 1))} USD</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

        </div>{/* /content */}
      </div>
    </>
  );
}
