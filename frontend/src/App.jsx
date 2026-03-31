import { useState, useRef, useEffect } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function renderMarkdown(text) {
  return text.split("\n").map((line, i) => {
    if (!line.trim()) return <div key={i} style={{ height: 6 }} />;
    if (line.startsWith("### ")) return <h3 key={i} style={{ margin: "10px 0 3px", fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>{line.slice(4)}</h3>;
    if (line.startsWith("## ")) return <h2 key={i} style={{ margin: "14px 0 4px", fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)" }}>{line.slice(3)}</h2>;
    if (line.startsWith("- ") || line.startsWith("* "))
      return <div key={i} style={{ display: "flex", gap: 7, margin: "2px 0", fontSize: 13.5, color: "var(--color-text-primary)" }}>
        <span style={{ color: "var(--color-text-secondary)", marginTop: 2, fontSize: 11 }}>▸</span>
        <span dangerouslySetInnerHTML={{ __html: line.slice(2).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }} />
      </div>;
    if (/^\d+\./.test(line))
      return <div key={i} style={{ display: "flex", gap: 7, margin: "2px 0", fontSize: 13.5, color: "var(--color-text-primary)" }}>
        <span style={{ minWidth: 18, fontWeight: 500, color: "var(--color-text-secondary)" }}>{line.match(/^\d+/)[0]}.</span>
        <span dangerouslySetInnerHTML={{ __html: line.replace(/^\d+\.\s*/, "").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }} />
      </div>;
    return <p key={i} style={{ margin: "2px 0", fontSize: 13.5, lineHeight: 1.65, color: "var(--color-text-primary)" }}
      dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }} />;
  });
}

function SidebarSection({ label, icon, defaultOpen = true, accent, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{
      borderRadius: 10,
      border: `0.5px solid ${accent ? "var(--color-border-info)" : "var(--color-border-tertiary)"}`,
      overflow: "hidden",
      background: accent ? "var(--color-background-info)" : "var(--color-background-secondary)",
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "9px 12px", background: "none", border: "none", cursor: "pointer",
          borderBottom: open ? `0.5px solid ${accent ? "var(--color-border-info)" : "var(--color-border-tertiary)"}` : "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span style={{ fontSize: 13 }}>{icon}</span>
          <span style={{ fontSize: 12, fontWeight: 600, color: accent ? "var(--color-text-info)" : "var(--color-text-primary)", letterSpacing: 0.2 }}>{label}</span>
        </div>
        <span style={{
          fontSize: 10, color: "var(--color-text-secondary)",
          transform: open ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.2s",
          display: "inline-block",
        }}>▼</span>
      </button>
      {open && (
        <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [datasetInfo, setDatasetInfo] = useState(null);
  const [datasetSource, setDatasetSource] = useState("default");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef();
  const textareaRef = useRef();

  useEffect(() => {
    axios.get(`${API}/status`).then(res => {
      if (res.data.csv_loaded) {
        setDatasetInfo({ ...res.data.info, source: "default" });
        setDatasetSource("default");
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleFile = async (file) => {
    if (!file?.name.endsWith(".csv")) { setUploadError("Please upload a .csv file"); return; }
    setUploading(true); setUploadError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await axios.post(`${API}/upload-csv`, form);
      setDatasetInfo({ rows: res.data.message, columns: res.data.columns, source: "custom" });
      setDatasetSource("custom");
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `Custom dataset loaded — **${res.data.message}** with columns: ${res.data.columns.join(", ")}.\n\nI'm now using this dataset for all answers.`
      }]);
    } catch (e) {
      setUploadError(e.response?.data?.detail || "Upload failed.");
    }
    setUploading(false);
  };

  const sendMessage = async () => {
    const q = input.trim();
    if (!q || thinking) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setMessages(prev => [...prev,
      { role: "user", content: q },
      { role: "assistant", content: "", loading: true }
    ]);
    setThinking(true);
    const history = messages.filter(m => !m.loading).map(m => ({ role: m.role, content: m.content }));
    try {
      const res = await axios.post(`${API}/chat`, { question: q, history });
      setMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: res.data.response }]);
    } catch (e) {
      setMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: "⚠️ " + (e.response?.data?.detail || "Something went wrong."), error: true }]);
    }
    setThinking(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const isReady = !!datasetInfo;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body, #root { height: 100%; font-family: 'DM Sans', sans-serif; }
        #root { display: flex; flex-direction: column; border: none; width: 100%; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: var(--color-border-secondary, #d0d0d0); border-radius: 4px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:0.3} 50%{opacity:1} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideDown { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>

        {/* ── SIDEBAR ── */}
        <div style={{
          width: 268, flexShrink: 0, display: "flex", flexDirection: "column",
          background: "var(--color-background-tertiary)",
          borderRight: "0.5px solid var(--color-border-tertiary)",
          overflow: "hidden",
        }}>
          {/* Header — distinct top band */}
          <div style={{
            padding: "16px 14px 14px",
            background: "var(--color-background-primary)",
            borderBottom: "0.5px solid var(--color-border-tertiary)",
            flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div style={{
                width: 30, height: 30, borderRadius: 8,
                background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 14, flexShrink: 0,
              }}>🩺</div>
              <div>
                <p style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)", lineHeight: 1.2 }}>MedAnalyst AI</p>
                <p style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Medical dataset chatbot</p>
              </div>
            </div>
          </div>

          {/* Scrollable sections */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 12px", display: "flex", flexDirection: "column", gap: 8 }}>

            {/* Section 1 — Active Dataset */}
            <SidebarSection label="Active Dataset" icon="📊" defaultOpen={true} accent={datasetSource === "custom"}>
              {!datasetInfo ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 12, height: 12, border: "2px solid #6366f1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite", flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Loading default dataset…</span>
                </div>
              ) : (
                <>
                  {/* Source badge */}
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={{
                      width: 7, height: 7, borderRadius: "50%", flexShrink: 0,
                      background: datasetSource === "custom" ? "#3b82f6" : "#22c55e",
                    }} />
                    <span style={{
                      fontSize: 12, fontWeight: 600,
                      color: datasetSource === "custom" ? "var(--color-text-info)" : "var(--color-text-success)",
                    }}>
                      {datasetSource === "custom" ? "Custom upload" : "Default dataset"}
                    </span>
                  </div>

                  {/* Stats row */}
                  {datasetInfo.rows && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <div style={{
                        flex: 1, background: "var(--color-background-primary)",
                        border: "0.5px solid var(--color-border-tertiary)",
                        borderRadius: 8, padding: "7px 10px",
                      }}>
                        <p style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 1 }}>Rows</p>
                        <p style={{ fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)" }}>{datasetInfo.rows}</p>
                      </div>
                      <div style={{
                        flex: 1, background: "var(--color-background-primary)",
                        border: "0.5px solid var(--color-border-tertiary)",
                        borderRadius: 8, padding: "7px 10px",
                      }}>
                        <p style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 1 }}>Columns</p>
                        <p style={{ fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)" }}>{datasetInfo.columns?.length ?? "—"}</p>
                      </div>
                    </div>
                  )}

                  {/* Column pills */}
                  {datasetInfo.columns?.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {datasetInfo.columns.map(col => (
                        <span key={col} style={{
                          background: "var(--color-background-primary)",
                          border: "0.5px solid var(--color-border-tertiary)",
                          borderRadius: 6, padding: "2px 7px",
                          fontSize: 11, color: "var(--color-text-secondary)",
                        }}>{col}</span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </SidebarSection>

            {/* Section 2 — Upload Custom Data */}
            <SidebarSection label="Upload Custom Data" icon="📂" defaultOpen={false}>
              <p style={{ fontSize: 11, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
                Upload your own CSV to override the default dataset for this session.
              </p>

              {/* Drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
                onClick={() => fileRef.current.click()}
                style={{
                  border: `1.5px dashed ${dragOver ? "#6366f1" : "var(--color-border-secondary)"}`,
                  borderRadius: 10, padding: "16px 12px", textAlign: "center", cursor: "pointer",
                  background: dragOver ? "rgba(99,102,241,0.05)" : "var(--color-background-primary)",
                  transition: "all 0.18s",
                }}
              >
                {uploading ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <div style={{ width: 13, height: 13, border: "2px solid #6366f1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                    <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Uploading…</span>
                  </div>
                ) : (
                  <>
                    <p style={{ fontSize: 20, marginBottom: 5 }}>📄</p>
                    <p style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 2 }}>
                      Drop CSV here
                    </p>
                    <p style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>or click to browse</p>
                  </>
                )}
                <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }}
                  onChange={(e) => handleFile(e.target.files[0])} />
              </div>

              {uploadError && (
                <div style={{
                  background: "var(--color-background-danger)",
                  border: "0.5px solid var(--color-border-danger)",
                  borderRadius: 8, padding: "8px 10px",
                  fontSize: 12, color: "var(--color-text-danger)",
                }}>
                  ⚠️ {uploadError}
                </div>
              )}

              {datasetSource === "custom" && (
                <div style={{
                  background: "var(--color-background-success)",
                  border: "0.5px solid var(--color-border-success)",
                  borderRadius: 8, padding: "8px 10px",
                  fontSize: 12, color: "var(--color-text-success)", fontWeight: 500,
                }}>
                  ✓ Custom dataset active
                </div>
              )}
            </SidebarSection>

            {/* Section 3 — How to use */}
            <SidebarSection label="How to use" icon="💡" defaultOpen={false}>
              {[
                ["Ask about a disease", `"What are the symptoms of dengue?"`],
                ["Describe symptoms", `"I have fever and joint pain — what could it be?"`],
                ["Ask for diagnosis steps", `"How is tuberculosis diagnosed?"`],
                ["Check risk levels", `"What's the risk level for hypertension?"`],
              ].map(([title, example]) => (
                <div key={title} style={{
                  background: "var(--color-background-primary)",
                  border: "0.5px solid var(--color-border-tertiary)",
                  borderRadius: 8, padding: "8px 10px", cursor: "pointer",
                }}
                  onClick={() => { setInput(example.replace(/"/g, "")); textareaRef.current?.focus(); }}
                >
                  <p style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-primary)", marginBottom: 2 }}>{title}</p>
                  <p style={{ fontSize: 11, color: "var(--color-text-secondary)", fontStyle: "italic" }}>{example}</p>
                </div>
              ))}
            </SidebarSection>

          </div>

          {/* Footer — distinct bottom band */}
          <div style={{
            padding: "10px 14px",
            borderTop: "0.5px solid var(--color-border-tertiary)",
            background: "var(--color-background-primary)",
            flexShrink: 0,
          }}>
            <p style={{ fontSize: 11, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
              Not a substitute for professional medical advice. Consult a licensed doctor.
            </p>
          </div>
        </div>

        {/* ── CHAT ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "var(--color-background-primary)" }}>

          {/* Chat topbar */}
          <div style={{
            padding: "12px 20px",
            borderBottom: "0.5px solid var(--color-border-tertiary)",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            background: "var(--color-background-primary)", flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: isReady ? "#22c55e" : "#f59e0b", flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                {isReady ? `Using ${datasetSource === "custom" ? "custom" : "default"} dataset` : "Connecting…"}
              </span>
            </div>
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                style={{
                  background: "none", border: "0.5px solid var(--color-border-secondary)",
                  borderRadius: 6, padding: "4px 10px", fontSize: 12,
                  color: "var(--color-text-secondary)", cursor: "pointer",
                }}
              >
                Clear chat
              </button>
            )}
          </div>

          {/* Empty state */}
          {messages.length === 0 && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, padding: 32 }}>
              <div style={{ fontSize: 32 }}>🩺</div>
              <p style={{ fontSize: 17, fontWeight: 600, color: "var(--color-text-primary)", textAlign: "center" }}>
                {isReady ? "Ask anything about the dataset" : "Loading dataset…"}
              </p>
              <p style={{ fontSize: 13, color: "var(--color-text-secondary)", textAlign: "center", maxWidth: 360, lineHeight: 1.6 }}>
                {isReady
                  ? "Try the example prompts in the sidebar, or type your own question below."
                  : "The default dataset is loading. This only takes a moment."}
              </p>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
              {messages.map((msg, i) => (
                <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", gap: 9, animation: "fadeUp 0.18s ease" }}>
                  {msg.role === "assistant" && (
                    <div style={{
                      width: 26, height: 26, borderRadius: 7,
                      background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 12, flexShrink: 0, marginTop: 2,
                    }}>🩺</div>
                  )}
                  <div style={{
                    maxWidth: "70%",
                    background: msg.role === "user"
                      ? "linear-gradient(135deg,#6366f1,#7c3aed)"
                      : "var(--color-background-secondary)",
                    color: msg.role === "user" ? "#fff" : "var(--color-text-primary)",
                    borderRadius: msg.role === "user" ? "14px 14px 3px 14px" : "3px 14px 14px 14px",
                    padding: "10px 13px",
                    border: msg.role === "assistant" ? "0.5px solid var(--color-border-tertiary)" : "none",
                    ...(msg.error ? { borderColor: "var(--color-border-danger)", background: "var(--color-background-danger)" } : {})
                  }}>
                    {msg.loading
                      ? <div style={{ display: "flex", gap: 4, alignItems: "center", padding: "3px 0" }}>
                          {[0,1,2].map(j => <div key={j} style={{ width: 5, height: 5, borderRadius: "50%", background: "#6366f1", animation: `pulse 1.2s ease ${j*0.18}s infinite` }} />)}
                        </div>
                      : msg.role === "assistant"
                        ? renderMarkdown(msg.content)
                        : <p style={{ fontSize: 14, lineHeight: 1.6, margin: 0 }}>{msg.content}</p>
                    }
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}

          {/* Input bar */}
          <div style={{ padding: "10px 16px 16px", borderTop: "0.5px solid var(--color-border-tertiary)", flexShrink: 0 }}>
            <div style={{
              display: "flex", gap: 9, alignItems: "flex-end",
              background: "var(--color-background-secondary)",
              border: "0.5px solid var(--color-border-secondary)",
              borderRadius: 13, padding: "9px 11px",
            }}>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isReady ? "Ask anything… (Enter to send, Shift+Enter for new line)" : "Loading dataset…"}
                disabled={!isReady}
                rows={1}
                style={{
                  flex: 1, background: "none", border: "none", outline: "none", resize: "none",
                  color: "var(--color-text-primary)", fontSize: 14, lineHeight: 1.6,
                  fontFamily: "'DM Sans', sans-serif", maxHeight: 120, overflowY: "auto",
                  opacity: isReady ? 1 : 0.4,
                }}
                onInput={(e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; }}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || thinking || !isReady}
                style={{
                  width: 32, height: 32, borderRadius: 8, border: "none", cursor: "pointer",
                  background: input.trim() && !thinking && isReady ? "linear-gradient(135deg,#6366f1,#7c3aed)" : "var(--color-border-secondary)",
                  color: "#fff", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "all 0.15s", flexShrink: 0,
                }}
              >
                {thinking
                  ? <div style={{ width: 12, height: 12, border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                  : "↑"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}