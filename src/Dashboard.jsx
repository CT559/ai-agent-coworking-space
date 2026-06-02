import { useState, useEffect, useRef, useCallback } from "react";

// ============================================================
// MOCK DATA
// ============================================================
const MOCK_DATA = {
  thread_output: [
    "🧵 1/5 | RWA on Arc Network 2026: The $10T opportunity is finally here. Arc's stablecoin-native L1 just processed $2.3B in tokenized real estate settlements — zero gas friction, instant finality. This is what 'DeFi for the real world' actually looks like. 🏗️ #RWA #ArcNetwork",
    "2/5 | Why Arc? Traditional blockchains force RWA protocols into gas-fee roulette. Arc's native USDC infrastructure eliminates this entirely. Every tokenized bond, invoice, and property deed settles in predictable micro-cents. Institutions are noticing. 👀 #Web3 #Stablecoin",
    "3/5 | The numbers don't lie: Q1 2026 saw 340% YoY growth in Arc RWA TVL. BlackRock's tokenized fund, Franklin Templeton's on-chain MMF, and 17 new real-estate protocols all chose Arc. Why? Programmable dollar flows + compliance rails built-in. 📈 #TradFi #DeFi",
    "4/5 | Agentic Economy unlock: AI agents now autonomously manage RWA portfolios on Arc. Imagine a 24/7 yield optimizer that rebalances tokenized T-bills, commercial paper, and real estate — paying itself in USDC microtransactions per computation. This is Arc's killer app. 🤖💸 #AIAgents",
    "5/5 | The convergence is inevitable: RWA + Stablecoin-Native L1 + AI Agents = the new financial primitive. Arc Network isn't just a blockchain. It's the settlement layer for the Agentic Economy. Strap in. 🚀 The next 18 months will redefine finance as we know it. #Arc #RWA2026",
  ],
  summary_output:
    "The Agentic Economy represents a fundamental shift in how value flows through digital infrastructure. As AI agents gain the ability to autonomously transact, negotiate contracts, and allocate resources, the demand for programmable, frictionless payment rails becomes existential. Arc Network's stablecoin-native L1 architecture — with Circle's USDC as a first-class citizen — provides exactly this substrate. Unlike legacy blockchains where every micropayment burns gas and introduces latency, Arc enables sub-cent, sub-second settlements that make AI-to-AI economic coordination economically viable at scale. In 2026, we're witnessing the early emergence of agent-driven capital markets: autonomous research agents paid per insight, creative agents compensated per generation, and coordination agents earning fees for orchestrating complex multi-step workflows — all settling in real-time on Arc's immutable ledger. This is the infrastructure layer that transforms AI from a cost center into an economic participant.",
  // High-quality cinematic Unsplash images relevant to RWA / blockchain / finance
  cover_image:
    "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?q=80&w=1200&auto=format&fit=crop",
  concept_3d:
    "https://images.unsplash.com/photo-1642104704074-907c0698cbd9?q=80&w=1200&auto=format&fit=crop",
};

// ============================================================
// LANGUAGE PROMPTS
// ============================================================
const LANG_PROMPTS = {
  VI: "Hãy tạo một chuỗi nội dung viral về xu hướng RWA trên blockchain năm 2026, tập trung vào vai trò của stablecoin-native L1 như Arc Network.",
  EN: "Generate a viral content thread focusing on 2026 RWA trends, emphasizing the paradigm shift of stablecoin-native L1 infrastructure like Arc Network.",
  JP: "Arc NetworkのようなステーブルコインネイティブL1の役割に焦点を当て、2026年のRWAトレンドに関するバイラルコンテンツを作成してください。",
};

// ============================================================
// CONSTANTS
// ============================================================
const INITIAL_BALANCE = 5.0;
const BURN_RATE_PER_100MS = 0.00008;
const CIRCUIT_BREAKER_THRESHOLD = 4.8;
const REFILL_AMOUNT = 3.0;

// ============================================================
// MAIN DASHBOARD COMPONENT
// ============================================================
export default function Dashboard() {
  // Core state
  const [walletConnected, setWalletConnected] = useState(false);
  const [workspaceLaunched, setWorkspaceLaunched] = useState(false);
  const [currentSecond, setCurrentSecond] = useState(0);
  const [sessionBalance, setSessionBalance] = useState(INITIAL_BALANCE);
  const [totalConsumed, setTotalConsumed] = useState(0);
  const [isWaitingForFunds, setIsWaitingForFunds] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [isStopped, setIsStopped] = useState(false);

  // Agent earnings
  const [alexEarned, setAlexEarned] = useState(0);
  const [lunaEarned, setLunaEarned] = useState(0);
  const [kaiEarned, setKaiEarned] = useState(0);

  // Agent statuses
  const [alexStatus, setAlexStatus] = useState("Idle");
  const [lunaStatus, setLunaStatus] = useState("Idle");
  const [kaiStatus, setKaiStatus] = useState("Idle");

  // Terminal logs
  const [terminalLogs, setTerminalLogs] = useState([
    "[SYSTEM]: Arc Testnet node connected. Awaiting workspace initialization...",
  ]);

  // Language & prompt state
  const [activeLang, setActiveLang] = useState("VI");
  const [promptText, setPromptText] = useState(LANG_PROMPTS["VI"]);

  // Refs for intervals
  const timerRef = useRef(null);
  const secondRef = useRef(0);
  const balanceRef = useRef(INITIAL_BALANCE);
  const consumedRef = useRef(0);
  const isWaitingRef = useRef(false);
  const isStoppedRef = useRef(false);
  const terminalRef = useRef(null);

  const addLog = useCallback((msg) => {
    setTerminalLogs((prev) => {
      const ts = new Date().toISOString().substr(11, 8);
      return [...prev.slice(-30), `[${ts}] ${msg}`];
    });
  }, []);

  // Auto-scroll terminal
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminalLogs]);

  // Language switcher
  const handleLangSwitch = (lang) => {
    setActiveLang(lang);
    setPromptText(LANG_PROMPTS[lang]);
  };

  // Main simulation tick (100ms)
  const tick = useCallback(() => {
    if (isStoppedRef.current) return;

    secondRef.current += 0.1;
    const s = secondRef.current;
    const sec = Math.floor(s);

    setCurrentSecond(sec);

    // Determine active agent
    let activeAgent = null;
    if (sec >= 11 && sec <= 50 && !isWaitingRef.current) activeAgent = "alex";
    else if (sec >= 69 && sec <= 90 && !isWaitingRef.current) activeAgent = "alex";
    else if (sec >= 91 && sec <= 120) activeAgent = "luna";
    else if (sec >= 121 && sec <= 160) activeAgent = "kai";

    const burning = activeAgent !== null && !isWaitingRef.current;

    if (burning) {
      const newConsumed = consumedRef.current + BURN_RATE_PER_100MS;
      const newBalance = balanceRef.current - BURN_RATE_PER_100MS;

      if (newConsumed >= CIRCUIT_BREAKER_THRESHOLD && !isWaitingRef.current) {
        isWaitingRef.current = true;
        setIsWaitingForFunds(true);
        setAlexStatus("Waiting for Funds");
        addLog("[CRITICAL WARNING]: NanopayCoordinator circuit breaker triggered. Payment stream halted to prevent wallet drain.");
        addLog("[SYSTEM]: Budget threshold $4.8000 USDC exceeded. Awaiting emergency refill...");
      } else if (!isWaitingRef.current) {
        consumedRef.current = newConsumed;
        balanceRef.current = newBalance;
        setSessionBalance(parseFloat(newBalance.toFixed(6)));
        setTotalConsumed(parseFloat(newConsumed.toFixed(6)));

        if (activeAgent === "alex") {
          setAlexEarned((prev) => parseFloat((prev + BURN_RATE_PER_100MS * 0.7).toFixed(6)));
        } else if (activeAgent === "luna") {
          setLunaEarned((prev) => parseFloat((prev + BURN_RATE_PER_100MS * 0.7).toFixed(6)));
        } else if (activeAgent === "kai") {
          setKaiEarned((prev) => parseFloat((prev + BURN_RATE_PER_100MS * 0.7).toFixed(6)));
        }
      }
    }

    // Phase transitions (whole-second boundaries)
    if (s % 1 < 0.1) {
      if (sec === 11) {
        setAlexStatus("Processing");
        setLunaStatus("Idle");
        setKaiStatus("Idle");
        addLog("[0xTorin_559...F59]: Initializing Alex Research Agent...");
        addLog("[0xAlex...]: Scanning BlockRun.AI... Fetching RWA 2026 data on Arc Network...");
      }
      if (sec === 25) {
        addLog("[0xAlex...]: Indexing 847 on-chain RWA transactions. Parsing Circle USDC settlement data...");
      }
      if (sec === 38) {
        addLog("[0xAlex...]: Cross-referencing Arc Testnet block #4,892,301... Data integrity verified. ✓");
      }
      if (sec === 51 && !isWaitingRef.current) {
        addLog("[ARC NODE]: Stream velocity: 0.0008 USDC/s. Threshold approaching...");
      }
      if (sec === 69 && !isWaitingRef.current) {
        addLog("[0xAlex...]: Refill confirmed. Resuming research pipeline...");
        addLog("[0xAlex...]: Finalizing RWA dataset. Preparing handoff to Luna...");
      }
      if (sec === 91) {
        setAlexStatus("Done");
        setLunaStatus("Processing");
        addLog("[0xAlex...]: Task completed. Dataset packaged → 2.3MB. Handing over to Luna Writer Agent.");
        addLog("[0xLuna...]: Receiving data from Alex. Calling Groq Llama-3.1-70B... Drafting Twitter Thread...");
      }
      if (sec === 105) {
        addLog("[0xLuna...]: Thread draft v1 complete. Running viral-score optimizer (score: 94/100)...");
      }
      if (sec === 121) {
        setLunaStatus("Done");
        setKaiStatus("Processing");
        addLog("[0xLuna...]: Thread finalized. 5 tweets queued. Handoff → Kai Designer Agent.");
        addLog("[0xKai...]: Received brief from Luna. Calling Flux.1 API... Generating 3D Isometric Space Artwork...");
      }
      if (sec === 140) {
        addLog("[0xKai...]: Rendering 4K concept art... 73% complete. ETA: 18s...");
      }
      if (sec === 161) {
        setKaiStatus("Done");
        setAlexStatus("Done");
        setLunaStatus("Done");
        setIsComplete(true);
        isStoppedRef.current = true;
        setIsStopped(true);
        addLog("[SYSTEM]: ✅ All agents completed. Total cost: " + consumedRef.current.toFixed(4) + " USDC.");
        addLog("[ARC NETWORK]: Final output production committed to chain. Block finalized. ✓");
        addLog("[0xTorin_559...F59]: Session closed. Verified by @Torin_559 on Arc Testnet.");
        if (timerRef.current) clearInterval(timerRef.current);
      }
    }
  }, [addLog]);

  const launchWorkspace = () => {
    if (!walletConnected) return;
    setWorkspaceLaunched(true);
    secondRef.current = 10;
    addLog("[SYSTEM]: Agent Workspace initialized. Session ID: 0x7f3a...b291");
    addLog("[ARC NETWORK]: Smart contract deployed. NanopayCoordinator active.");
    addLog("[SYSTEM]: Budget cap set: $5.0000 USDC. Burn rate: $0.0008/s.");
    addLog("[AUTH]: Operator @Torin_559 verified. Workspace access granted.");
    timerRef.current = setInterval(tick, 100);
  };

  const handleRefill = () => {
    if (!isWaitingForFunds) return;
    const newBalance = balanceRef.current + REFILL_AMOUNT;
    balanceRef.current = newBalance;
    isWaitingRef.current = false;
    setSessionBalance(parseFloat(newBalance.toFixed(6)));
    setIsWaitingForFunds(false);
    setAlexStatus("Processing");
    addLog("[SYSTEM]: One-Click Refill executed. +3.0000 USDC injected into session.");
    addLog("[ARC NETWORK]: NanopayCoordinator resumed. Payment stream restored.");
    addLog("[0xAlex...]: Funds received. Continuing research pipeline...");
  };

  const handleReset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    secondRef.current = 0;
    balanceRef.current = INITIAL_BALANCE;
    consumedRef.current = 0;
    isWaitingRef.current = false;
    isStoppedRef.current = false;
    setWalletConnected(false);
    setWorkspaceLaunched(false);
    setCurrentSecond(0);
    setSessionBalance(INITIAL_BALANCE);
    setTotalConsumed(0);
    setIsWaitingForFunds(false);
    setIsComplete(false);
    setIsStopped(false);
    setAlexEarned(0);
    setLunaEarned(0);
    setKaiEarned(0);
    setAlexStatus("Idle");
    setLunaStatus("Idle");
    setKaiStatus("Idle");
    setActiveLang("VI");
    setPromptText(LANG_PROMPTS["VI"]);
    setTerminalLogs(["[SYSTEM]: Arc Testnet node connected. Awaiting workspace initialization..."]);
  };

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  // ============================================================
  // STYLE HELPERS
  // ============================================================
  const getAgentBorderColor = (agent, status) => {
    if (status !== "Processing") return "1px solid rgba(255,255,255,0.06)";
    if (agent === "alex") return "1px solid #38bdf8";
    if (agent === "luna") return "1px solid #a78bfa";
    if (agent === "kai") return "1px solid #fb923c";
    return "1px solid rgba(255,255,255,0.06)";
  };

  const getAgentGlow = (agent, status) => {
    if (status !== "Processing") return "none";
    if (agent === "alex") return "0 0 24px rgba(56,189,248,0.35), 0 0 48px rgba(56,189,248,0.1)";
    if (agent === "luna") return "0 0 24px rgba(167,139,250,0.35), 0 0 48px rgba(167,139,250,0.1)";
    if (agent === "kai") return "0 0 24px rgba(251,146,60,0.35), 0 0 48px rgba(251,146,60,0.1)";
    return "none";
  };

  const getStatusDotClass = (status) => {
    if (status === "Processing") return "dot-processing";
    if (status === "Waiting for Funds") return "dot-warning";
    return "dot-idle";
  };

  const getBalanceColor = () => {
    if (isWaitingForFunds) return "#facc15";
    if (sessionBalance < 1) return "#f87171";
    return "#f0fdf4";
  };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div style={{
      minHeight: "100vh",
      background: "#09090b",
      color: "#e4e4e7",
      fontFamily: "'Courier New', Courier, monospace",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}>
      {/* TOP HEADER BAR */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: "rgba(9,9,11,0.95)",
        backdropFilter: "blur(10px)",
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%", background: "#22d3ee",
            boxShadow: "0 0 8px #22d3ee",
          }} className="dot-processing" />
          <span style={{ color: "#22d3ee", fontWeight: "bold", fontSize: 13, letterSpacing: 2 }}>
            ARC TESTNET
          </span>
          <span style={{ color: "#3f3f46", fontSize: 11, marginLeft: 8 }}>
            ◆ AI AGENT CO-WORKING SPACE v2.4.1
          </span>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          {/* X Handle badge */}
          <div style={{
            display: "flex", gap: 5, alignItems: "center",
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 6, padding: "4px 10px",
          }}>
            <span style={{ fontSize: 10, color: "#71717a" }}>𝕏</span>
            <span style={{ fontSize: 11, color: "#a1a1aa", letterSpacing: 0.5 }}>@Torin_559</span>
          </div>
          {workspaceLaunched && (
            <span style={{ color: "#71717a", fontSize: 11 }}>
              SESSION: {currentSecond}s / 180s
            </span>
          )}
          <div style={{
            display: "flex", gap: 4, alignItems: "center",
            background: "rgba(34,211,238,0.05)", border: "1px solid rgba(34,211,238,0.15)",
            borderRadius: 6, padding: "4px 10px",
          }}>
            <span style={{ fontSize: 10, color: "#22d3ee" }}>BLOCK</span>
            <span style={{ fontSize: 11, color: "#a1a1aa" }}>#4,892,301</span>
          </div>
        </div>
      </div>

      {/* MAIN 3-COLUMN LAYOUT */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "280px 1fr 300px",
        gap: 12,
        padding: "12px",
        flex: 1,
        overflow: "hidden",
      }}>

        {/* ==================== COL 1: CONTROL PANEL ==================== */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, overflow: "hidden" }}>

          <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 3, textTransform: "uppercase" }}>
            ◈ Control Panel
          </div>

          {/* Wallet Card */}
          <div style={{
            background: "#18181b",
            borderRadius: 12,
            border: walletConnected
              ? "1px solid rgba(34,211,238,0.3)"
              : "1px solid rgba(255,255,255,0.06)",
            padding: 14,
            boxShadow: walletConnected ? "0 0 20px rgba(34,211,238,0.08)" : "none",
          }}>
            <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2, marginBottom: 10 }}>
              WALLET STATUS
            </div>
            {!walletConnected ? (
              <button
                onClick={() => {
                  setWalletConnected(true);
                  addLog("[WALLET]: MetaMask connected. Address: Torin_559....F59 on Arc Testnet.");
                  addLog("[AUTH]: X account @Torin_559 linked to session.");
                }}
                style={{
                  width: "100%",
                  padding: "10px",
                  background: "linear-gradient(135deg, #1c1c1e 0%, #2a2a2d 100%)",
                  color: "#a1a1aa",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 12,
                  letterSpacing: 1,
                  transition: "all 0.2s",
                  fontFamily: "monospace",
                }}
                className="btn-hover"
              >
                🔌 Connect Wallet
              </button>
            ) : (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
                  <span style={{ color: "#4ade80", fontSize: 11, letterSpacing: 1 }}>CONNECTED</span>
                </div>
                {/* Wallet address with Torin_559 identity */}
                <div style={{
                  padding: "8px 10px",
                  background: "rgba(34,211,238,0.05)",
                  borderRadius: 8,
                  border: "1px solid rgba(34,211,238,0.12)",
                  marginBottom: 6,
                }}>
                  <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 1, marginBottom: 3 }}>OPERATOR</div>
                  <div style={{ color: "#22d3ee", fontSize: 13, fontWeight: "bold", letterSpacing: 0.5 }}>
                    Torin_559
                    <span style={{ color: "#52525b", fontSize: 10, fontWeight: "normal" }}>....F59</span>
                  </div>
                </div>
                {/* X account */}
                <div style={{
                  padding: "6px 10px",
                  background: "rgba(255,255,255,0.02)",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.06)",
                  marginBottom: 6,
                  display: "flex", alignItems: "center", gap: 6,
                }}>
                  <span style={{ fontSize: 11, color: "#71717a" }}>𝕏</span>
                  <span style={{ fontSize: 11, color: "#a1a1aa" }}>@Torin_559</span>
                  <span style={{ marginLeft: "auto", fontSize: 9, color: "#4ade80", background: "rgba(74,222,128,0.08)", padding: "2px 6px", borderRadius: 4, border: "1px solid rgba(74,222,128,0.2)" }}>
                    LINKED
                  </span>
                </div>
                <div style={{ fontSize: 9, color: "#52525b", marginBottom: 6 }}>Arc Testnet · Chain ID: 5042002</div>
                <div style={{
                  padding: "6px 10px",
                  background: "rgba(34,211,238,0.05)", borderRadius: 6,
                  border: "1px solid rgba(34,211,238,0.1)",
                }}>
                  <span style={{ fontSize: 10, color: "#71717a" }}>MASTER BALANCE: </span>
                  <span style={{ fontSize: 13, color: "#e4e4e7", fontWeight: "bold" }}>1,500 USDC</span>
                </div>
              </div>
            )}
          </div>

          {/* Mission Brief with Language Switcher */}
          <div style={{
            background: "#18181b",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.06)",
            padding: 14,
            flex: 1,
            display: "flex",
            flexDirection: "column",
          }}>
            {/* Header row with lang switcher */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8,
            }}>
              <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2 }}>
                MISSION BRIEF
              </div>
              {/* Language Switcher */}
              <div style={{ display: "flex", gap: 3 }}>
                {["VI", "EN", "JP"].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleLangSwitch(lang)}
                    style={{
                      padding: "2px 7px",
                      fontSize: 9,
                      letterSpacing: 1,
                      borderRadius: 4,
                      cursor: "pointer",
                      fontFamily: "monospace",
                      border: activeLang === lang
                        ? "1px solid rgba(34,211,238,0.5)"
                        : "1px solid rgba(255,255,255,0.06)",
                      background: activeLang === lang
                        ? "rgba(34,211,238,0.12)"
                        : "rgba(255,255,255,0.02)",
                      color: activeLang === lang ? "#22d3ee" : "#52525b",
                      transition: "all 0.15s",
                    }}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable textarea styled as terminal */}
            <div style={{ position: "relative", flex: 1 }}>
              <span style={{
                position: "absolute", top: 10, left: 10, fontSize: 11,
                color: "#22d3ee", zIndex: 1, pointerEvents: "none",
              }}>&gt;</span>
              <textarea
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                disabled={workspaceLaunched}
                style={{
                  width: "100%",
                  height: "100%",
                  minHeight: 90,
                  background: "#0c0c0e",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderRadius: 8,
                  padding: "10px 10px 10px 24px",
                  fontSize: 11,
                  lineHeight: 1.6,
                  color: workspaceLaunched ? "#52525b" : "#a1a1aa",
                  fontFamily: "'Courier New', monospace",
                  resize: "none",
                  outline: "none",
                  boxSizing: "border-box",
                  cursor: workspaceLaunched ? "not-allowed" : "text",
                }}
              />
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={launchWorkspace}
            disabled={!walletConnected || workspaceLaunched}
            style={{
              width: "100%",
              padding: "12px",
              background: workspaceLaunched
                ? "rgba(34,211,238,0.08)"
                : walletConnected
                ? "linear-gradient(135deg, #0e7490 0%, #0284c7 100%)"
                : "rgba(39,39,42,0.5)",
              color: workspaceLaunched ? "#22d3ee" : walletConnected ? "#fff" : "#52525b",
              border: workspaceLaunched
                ? "1px solid rgba(34,211,238,0.3)"
                : walletConnected
                ? "1px solid rgba(14,116,144,0.5)"
                : "1px solid rgba(255,255,255,0.05)",
              borderRadius: 10,
              cursor: walletConnected && !workspaceLaunched ? "pointer" : "default",
              fontSize: 12,
              fontWeight: "bold",
              letterSpacing: 2,
              transition: "all 0.3s",
              boxShadow: walletConnected && !workspaceLaunched
                ? "0 0 20px rgba(2,132,199,0.3)"
                : "none",
              fontFamily: "monospace",
            }}
          >
            {workspaceLaunched ? "⚡ WORKSPACE ACTIVE" : "🚀 LAUNCH AGENT WORKSPACE"}
          </button>

          {/* Session Config */}
          <div style={{
            background: "#18181b",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.05)",
            padding: 12,
          }}>
            <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2, marginBottom: 8 }}>
              SESSION CONFIG
            </div>
            {[
              { label: "MAX BUDGET CAP", value: "$5.00 USDC" },
              { label: "BURN RATE", value: "$0.0008/s" },
              { label: "CIRCUIT BREAKER", value: "$4.80 USDC" },
              { label: "PROTOCOL", value: "NanopayCoordinator" },
              { label: "NETWORK", value: "Arc Testnet" },
            ].map((item) => (
              <div key={item.label} style={{
                display: "flex", justifyContent: "space-between",
                padding: "3px 0", borderBottom: "1px solid rgba(255,255,255,0.03)",
              }}>
                <span style={{ fontSize: 10, color: "#52525b" }}>{item.label}</span>
                <span style={{ fontSize: 10, color: "#71717a" }}>{item.value}</span>
              </div>
            ))}
          </div>

          {/* Reset */}
          {isComplete && (
            <button
              onClick={handleReset}
              style={{
                width: "100%", padding: "10px",
                background: "rgba(239,68,68,0.1)", color: "#f87171",
                border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8,
                cursor: "pointer", fontSize: 11, letterSpacing: 1, fontFamily: "monospace",
              }}
            >
              ✕ Close Workspace
            </button>
          )}
        </div>

        {/* ==================== COL 2: AGENTIC WORKSPACE ==================== */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, overflow: "hidden" }}>
          <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 3, textTransform: "uppercase" }}>
            ◈ Agentic Workspace
          </div>

          {/* Agent Cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <AgentCard
              name="ALEX" role="Research Agent" model="GPT-4o + Arc Index"
              earned={alexEarned} status={alexStatus} agentKey="alex"
              accentColor="#38bdf8" icon="🔍"
              getAgentBorderColor={getAgentBorderColor} getAgentGlow={getAgentGlow}
              getStatusDotClass={getStatusDotClass}
            />
            <AgentCard
              name="LUNA" role="Writer Agent" model="Groq Llama-3.1-70B"
              earned={lunaEarned} status={lunaStatus} agentKey="luna"
              accentColor="#a78bfa" icon="✍️"
              getAgentBorderColor={getAgentBorderColor} getAgentGlow={getAgentGlow}
              getStatusDotClass={getStatusDotClass}
            />
            <AgentCard
              name="KAI" role="Designer Agent" model="Flux.1 Pro"
              earned={kaiEarned} status={kaiStatus} agentKey="kai"
              accentColor="#fb923c" icon="🎨"
              getAgentBorderColor={getAgentBorderColor} getAgentGlow={getAgentGlow}
              getStatusDotClass={getStatusDotClass}
            />
          </div>

          {/* Progress Bar */}
          {workspaceLaunched && (
            <div style={{
              background: "#18181b", borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.05)", padding: "10px 14px",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 10, color: "#52525b", letterSpacing: 2 }}>PIPELINE PROGRESS</span>
                <span style={{ fontSize: 10, color: "#71717a" }}>{Math.min(100, Math.floor((currentSecond / 180) * 100))}%</span>
              </div>
              <div style={{ height: 4, background: "#27272a", borderRadius: 2, overflow: "hidden" }}>
                <div style={{
                  height: "100%",
                  width: `${Math.min(100, (currentSecond / 180) * 100)}%`,
                  background: "linear-gradient(90deg, #22d3ee, #818cf8, #fb923c)",
                  borderRadius: 2, transition: "width 0.3s",
                }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                {[
                  { label: "RESEARCH", sec: 11, done: currentSecond >= 90 },
                  { label: "WRITING", sec: 91, done: currentSecond >= 120 },
                  { label: "DESIGN", sec: 121, done: currentSecond >= 160 },
                ].map((phase) => (
                  <span key={phase.label} style={{
                    fontSize: 9, letterSpacing: 1,
                    color: phase.done ? "#4ade80" : currentSecond >= phase.sec ? "#22d3ee" : "#3f3f46",
                  }}>
                    {phase.done ? "✓ " : ""}{phase.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* FINAL OUTPUT */}
          {isComplete && (
            <div style={{
              background: "#18181b",
              borderRadius: 14,
              border: "1px solid rgba(74,222,128,0.3)",
              padding: 16,
              boxShadow: "0 0 30px rgba(74,222,128,0.1)",
              overflow: "auto",
              flex: 1,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 8px #4ade80" }} />
                <span style={{ fontSize: 11, color: "#4ade80", letterSpacing: 2, fontWeight: "bold" }}>
                  FINAL OUTPUT PRODUCTION
                </span>
              </div>

              {/* Images side by side with overlaid watermarks */}
              <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                {/* Cover Image */}
                <div style={{ flex: 1, position: "relative" }}>
                  <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 1, marginBottom: 4 }}>COVER ART</div>
                  <div style={{ position: "relative", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <img
                      src={MOCK_DATA.cover_image}
                      alt="Arc Network RWA 2026 Cover"
                      style={{ width: "100%", height: 100, objectFit: "cover", display: "block" }}
                    />
                    {/* Gradient overlay */}
                    <div style={{
                      position: "absolute", inset: 0,
                      background: "linear-gradient(to top, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.1) 55%)",
                    }} />
                    {/* Brand watermark */}
                    <div style={{
                      position: "absolute", bottom: 0, left: 0, right: 0,
                      padding: "6px 8px",
                    }}>
                      <div style={{ fontSize: 8, color: "#22d3ee", letterSpacing: 1, lineHeight: 1.4, fontWeight: "bold" }}>
                        ARC NETWORK L1 — 2026 RWA ECOSYSTEM
                      </div>
                      <div style={{ fontSize: 7, color: "rgba(34,211,238,0.6)", letterSpacing: 0.5 }}>
                        Verified by Agent: Torin_559
                      </div>
                    </div>
                    {/* Top-right badge */}
                    <div style={{
                      position: "absolute", top: 6, right: 6,
                      background: "rgba(34,211,238,0.15)", border: "1px solid rgba(34,211,238,0.35)",
                      borderRadius: 4, padding: "2px 6px", fontSize: 7, color: "#22d3ee", letterSpacing: 1,
                    }}>
                      ◈ ARC
                    </div>
                  </div>
                </div>

                {/* 3D Concept */}
                <div style={{ flex: 1, position: "relative" }}>
                  <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 1, marginBottom: 4 }}>3D CONCEPT</div>
                  <div style={{ position: "relative", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <img
                      src={MOCK_DATA.concept_3d}
                      alt="Arc Network 3D Isometric Concept"
                      style={{ width: "100%", height: 100, objectFit: "cover", display: "block" }}
                    />
                    {/* Gradient overlay */}
                    <div style={{
                      position: "absolute", inset: 0,
                      background: "linear-gradient(to top, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.1) 55%)",
                    }} />
                    {/* Brand watermark */}
                    <div style={{
                      position: "absolute", bottom: 0, left: 0, right: 0,
                      padding: "6px 8px",
                    }}>
                      <div style={{ fontSize: 8, color: "#a78bfa", letterSpacing: 1, lineHeight: 1.4, fontWeight: "bold" }}>
                        ARC NETWORK L1 — 2026 RWA ECOSYSTEM
                      </div>
                      <div style={{ fontSize: 7, color: "rgba(167,139,250,0.6)", letterSpacing: 0.5 }}>
                        Verified by Agent: Torin_559
                      </div>
                    </div>
                    {/* Top-right badge */}
                    <div style={{
                      position: "absolute", top: 6, right: 6,
                      background: "rgba(167,139,250,0.15)", border: "1px solid rgba(167,139,250,0.35)",
                      borderRadius: 4, padding: "2px 6px", fontSize: 7, color: "#a78bfa", letterSpacing: 1,
                    }}>
                      ✦ KAI
                    </div>
                  </div>
                </div>
              </div>

              {/* Twitter Thread */}
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 2, marginBottom: 8 }}>
                  🐦 TWITTER THREAD — RWA 2026
                </div>
                {MOCK_DATA.thread_output.map((tweet, i) => (
                  <div key={i} style={{
                    padding: "8px 10px", marginBottom: 6,
                    background: "rgba(34,211,238,0.03)",
                    border: "1px solid rgba(34,211,238,0.1)",
                    borderRadius: 8, fontSize: 10, color: "#a1a1aa", lineHeight: 1.6,
                  }}>
                    {tweet}
                  </div>
                ))}
              </div>

              {/* Summary */}
              <div>
                <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 2, marginBottom: 6 }}>
                  📄 EXECUTIVE SUMMARY
                </div>
                <div style={{
                  padding: 10, background: "rgba(167,139,250,0.03)",
                  border: "1px solid rgba(167,139,250,0.1)", borderRadius: 8,
                  fontSize: 10, color: "#a1a1aa", lineHeight: 1.7,
                }}>
                  {MOCK_DATA.summary_output}
                </div>
                {/* Footer attribution */}
                <div style={{
                  marginTop: 8, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 6,
                }}>
                  <span style={{ fontSize: 8, color: "#3f3f46" }}>Produced by @Torin_559 · Arc Testnet · {new Date().toISOString().substr(0, 10)}</span>
                  <span style={{
                    fontSize: 8, color: "#4ade80", background: "rgba(74,222,128,0.08)",
                    padding: "1px 6px", borderRadius: 3, border: "1px solid rgba(74,222,128,0.2)",
                  }}>✓ ON-CHAIN</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ==================== COL 3: FINANCIAL LEDGER ==================== */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, overflow: "hidden" }}>
          <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 3, textTransform: "uppercase" }}>
            ◈ Financial Ledger
          </div>

          {/* Session Balance */}
          <div style={{
            background: "#18181b",
            borderRadius: 14,
            border: isWaitingForFunds
              ? "1px solid rgba(250,204,21,0.4)"
              : "1px solid rgba(255,255,255,0.06)",
            padding: 16,
            textAlign: "center",
            boxShadow: isWaitingForFunds ? "0 0 30px rgba(250,204,21,0.15)" : "none",
          }}>
            <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2, marginBottom: 8 }}>
              SESSION BALANCE
            </div>
            <div style={{
              fontSize: 32, fontWeight: "bold",
              color: getBalanceColor(),
              fontFamily: "'Courier New', monospace",
              letterSpacing: -1, lineHeight: 1, marginBottom: 4,
              transition: "color 0.3s",
            }}>
              ${sessionBalance.toFixed(4)}
            </div>
            <div style={{ fontSize: 10, color: "#52525b" }}>USDC</div>
            {isWaitingForFunds && (
              <div style={{
                marginTop: 8, padding: "4px 8px",
                background: "rgba(250,204,21,0.1)", borderRadius: 6,
                border: "1px solid rgba(250,204,21,0.3)",
                fontSize: 11, color: "#facc15", letterSpacing: 1,
              }} className="blink">
                ⚠️ BUDGET EXCEEDED
              </div>
            )}
          </div>

          {/* Stats Row */}
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{
              flex: 1, background: "#18181b", borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.05)", padding: "10px 12px",
            }}>
              <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 1, marginBottom: 4 }}>CONSUMED</div>
              <div style={{ fontSize: 15, color: "#f87171", fontFamily: "monospace" }}>
                ${totalConsumed.toFixed(4)}
              </div>
            </div>
            <div style={{
              flex: 1, background: "#18181b", borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.05)", padding: "10px 12px",
            }}>
              <div style={{ fontSize: 9, color: "#52525b", letterSpacing: 1, marginBottom: 4 }}>BURN RATE</div>
              <div style={{ fontSize: 15, color: "#a1a1aa", fontFamily: "monospace" }}>
                {isWaitingForFunds || !workspaceLaunched ? "0.0000" : "0.0008"}/s
              </div>
            </div>
          </div>

          {/* Flow Diagram */}
          <div style={{
            background: "#18181b", borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.05)", padding: 12,
          }}>
            <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2, marginBottom: 10 }}>
              PAYMENT FLOW
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{
                display: "inline-block", padding: "6px 16px",
                background: "rgba(34,211,238,0.08)", border: "1px solid rgba(34,211,238,0.2)",
                borderRadius: 8, fontSize: 11, color: "#22d3ee", marginBottom: 4,
              }}>
                SESSION POOL
              </div>
              <div style={{ fontSize: 16, color: "#3f3f46", lineHeight: 1 }}>│</div>
              {[
                { label: "ALEX", earned: alexEarned, color: "#38bdf8", status: alexStatus },
                { label: "LUNA", earned: lunaEarned, color: "#a78bfa", status: lunaStatus },
                { label: "KAI", earned: kaiEarned, color: "#fb923c", status: kaiStatus },
              ].map((agent) => (
                <div key={agent.label} style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 0" }}>
                  <div style={{ flex: 1, height: 1, background: agent.status === "Processing" ? agent.color + "66" : "rgba(255,255,255,0.05)" }} />
                  <div style={{ fontSize: 10, color: agent.status === "Processing" ? agent.color : "#3f3f46" }}>
                    {agent.status === "Processing" ? "▶" : "—"} {agent.label}
                  </div>
                  <div style={{ fontSize: 10, color: agent.status === "Processing" ? agent.color : "#3f3f46", fontFamily: "monospace" }}>
                    +{agent.earned.toFixed(4)}
                  </div>
                  <div style={{ flex: 1, height: 1, background: agent.status === "Processing" ? agent.color + "66" : "rgba(255,255,255,0.05)" }} />
                </div>
              ))}
            </div>
          </div>

          {/* Refill Button */}
          <button
            onClick={handleRefill}
            disabled={!isWaitingForFunds}
            className={isWaitingForFunds ? "btn-refill-active" : ""}
            style={{
              width: "100%", padding: "14px",
              background: isWaitingForFunds
                ? "linear-gradient(135deg, #854d0e 0%, #a16207 50%, #ca8a04 100%)"
                : "rgba(39,39,42,0.5)",
              color: isWaitingForFunds ? "#fef08a" : "#3f3f46",
              border: isWaitingForFunds
                ? "1px solid rgba(250,204,21,0.5)"
                : "1px solid rgba(255,255,255,0.05)",
              borderRadius: 10,
              cursor: isWaitingForFunds ? "pointer" : "default",
              fontSize: 12, fontWeight: "bold", letterSpacing: 1,
              fontFamily: "monospace",
              boxShadow: isWaitingForFunds ? "0 0 30px rgba(250,204,21,0.3)" : "none",
              transition: "all 0.3s",
            }}
          >
            {isWaitingForFunds ? "⚡ ONE-CLICK REFILL (+3.00 USDC)" : "💳 ONE-CLICK REFILL (+3.00 USDC)"}
          </button>

          {/* Agent Earnings Detail */}
          <div style={{
            background: "#18181b", borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.05)", padding: 12,
          }}>
            <div style={{ fontSize: 10, color: "#52525b", letterSpacing: 2, marginBottom: 10 }}>
              AGENT EARNINGS
            </div>
            {[
              { name: "Alex", role: "Research", earned: alexEarned, color: "#38bdf8", status: alexStatus },
              { name: "Luna", role: "Writing", earned: lunaEarned, color: "#a78bfa", status: lunaStatus },
              { name: "Kai", role: "Design", earned: kaiEarned, color: "#fb923c", status: kaiStatus },
            ].map((a) => (
              <div key={a.name} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.03)",
              }}>
                <div>
                  <div style={{ fontSize: 11, color: a.status === "Processing" ? a.color : "#71717a" }}>{a.name}</div>
                  <div style={{ fontSize: 9, color: "#3f3f46" }}>{a.role}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: a.earned > 0 ? "#4ade80" : "#3f3f46", fontFamily: "monospace" }}>
                    +{a.earned.toFixed(4)}
                  </div>
                  <div style={{ fontSize: 9, color: "#52525b" }}>USDC</div>
                </div>
              </div>
            ))}
          </div>

          {/* Terminal Log */}
          <div style={{
            flex: 1, background: "#020203", borderRadius: 12,
            border: "1px solid rgba(34,211,238,0.12)", padding: 10,
            overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0,
          }}>
            <div style={{ fontSize: 10, color: "#22d3ee", letterSpacing: 2, marginBottom: 8, flexShrink: 0 }}>
              ARC NETWORK — AGENT LOG
            </div>
            <div
              ref={terminalRef}
              style={{
                flex: 1, overflow: "auto",
                scrollbarWidth: "thin", scrollbarColor: "#1c1c1e transparent",
              }}
            >
              {terminalLogs.map((log, i) => (
                <div key={i} style={{
                  fontSize: 9, lineHeight: 1.7,
                  color: log.includes("CRITICAL") || log.includes("WARNING")
                    ? "#facc15"
                    : log.includes("✅") || log.includes("✓")
                    ? "#4ade80"
                    : i === terminalLogs.length - 1
                    ? "#22d3ee"
                    : "#4b7a6e",
                  fontFamily: "'Courier New', monospace",
                  wordBreak: "break-all",
                }}>
                  {log}
                </div>
              ))}
              <div style={{ fontSize: 10, color: "#22d3ee" }} className="cursor-blink">█</div>
            </div>
          </div>
        </div>
      </div>

      {/* KEYFRAME ANIMATIONS */}
      <style>{`
        @keyframes pulseGlow {
          0%, 100% { opacity: 1; box-shadow: 0 0 30px rgba(250,204,21,0.4); }
          50% { opacity: 0.7; box-shadow: 0 0 50px rgba(250,204,21,0.7), 0 0 80px rgba(250,204,21,0.3); }
        }
        @keyframes dotPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }
        @keyframes dotBlink {
          0%, 100% { opacity: 1; background: #facc15; box-shadow: 0 0 8px #facc15; }
          50% { opacity: 0.3; background: #ca8a04; box-shadow: 0 0 2px #ca8a04; }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes cursorBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes refillPulse {
          0%, 100% {
            box-shadow: 0 0 20px rgba(250,204,21,0.4), 0 0 40px rgba(250,204,21,0.2);
            transform: scale(1);
          }
          50% {
            box-shadow: 0 0 40px rgba(250,204,21,0.7), 0 0 80px rgba(250,204,21,0.4);
            transform: scale(1.02);
          }
        }
        .dot-processing {
          animation: dotPulse 1.2s ease-in-out infinite;
        }
        .dot-warning {
          animation: dotBlink 0.6s ease-in-out infinite !important;
        }
        .blink {
          animation: blink 0.8s ease-in-out infinite;
        }
        .cursor-blink {
          animation: cursorBlink 1s step-end infinite;
        }
        .btn-refill-active {
          animation: refillPulse 1s ease-in-out infinite;
        }
        .btn-hover:hover {
          background: linear-gradient(135deg, #27272a 0%, #3f3f46 100%) !important;
          color: #e4e4e7 !important;
        }
        textarea:focus {
          border-color: rgba(34,211,238,0.25) !important;
          box-shadow: 0 0 0 1px rgba(34,211,238,0.1);
        }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #27272a; border-radius: 2px; }
      `}</style>
    </div>
  );
}

// ============================================================
// AGENT CARD SUB-COMPONENT
// ============================================================
function AgentCard({
  name, role, model, earned, status, agentKey,
  accentColor, icon, getAgentBorderColor, getAgentGlow, getStatusDotClass,
}) {
  const isProcessing = status === "Processing";
  const isWaiting = status === "Waiting for Funds";
  const isDone = status === "Done";

  return (
    <div style={{
      background: "#18181b",
      borderRadius: 12,
      border: getAgentBorderColor(agentKey, status),
      padding: "12px 14px",
      boxShadow: getAgentGlow(agentKey, status),
      transition: "border 0.3s, box-shadow 0.3s",
      position: "relative",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 18 }}>{icon}</span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{
                fontSize: 12, fontWeight: "bold",
                color: isProcessing ? accentColor : isDone ? "#4ade80" : "#71717a",
                letterSpacing: 2,
              }}>
                {name}
              </span>
              {isDone && <span style={{ fontSize: 9, color: "#4ade80" }}>✓ DONE</span>}
            </div>
            <div style={{ fontSize: 10, color: "#52525b" }}>{role} · {model}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{
            fontSize: 10,
            color: isProcessing ? accentColor : isWaiting ? "#facc15" : isDone ? "#4ade80" : "#3f3f46",
            letterSpacing: 1,
          }}>
            {status.toUpperCase()}
          </span>
          <div
            className={getStatusDotClass(status)}
            style={{
              width: 10, height: 10, borderRadius: "50%",
              background: isProcessing ? accentColor : isWaiting ? "#facc15" : isDone ? "#4ade80" : "#27272a",
              boxShadow: isProcessing
                ? `0 0 8px ${accentColor}`
                : isWaiting ? "0 0 8px #facc15"
                : isDone ? "0 0 6px #4ade80"
                : "none",
            }}
          />
        </div>
      </div>
      <div style={{
        marginTop: 8, display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "4px 8px", background: "rgba(0,0,0,0.3)", borderRadius: 6,
      }}>
        <span style={{ fontSize: 9, color: "#52525b", letterSpacing: 1 }}>EARNED</span>
        <span style={{
          fontSize: 13, fontFamily: "monospace",
          color: earned > 0 ? "#4ade80" : "#27272a",
          fontWeight: "bold",
        }}>
          {earned.toFixed(4)} <span style={{ fontSize: 9, color: "#52525b" }}>USDC</span>
        </span>
      </div>
      {isProcessing && (
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0, height: 2,
          borderRadius: "0 0 12px 12px",
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
          animation: "dotPulse 1.5s ease-in-out infinite",
        }} />
      )}
    </div>
  );
}
