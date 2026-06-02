
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  createContext,
  useContext,
} from "react";

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────
const AGENT_IDS = ["alex", "luna", "kai"];

const AGENT_META = {
  alex: { label: "Alex", role: "Research", icon: "🔬", color: "#00f5d4" },
  luna: { label: "Luna", role: "Writer",   icon: "✍️",  color: "#f72585" },
  kai:  { label: "Kai",  role: "Designer", icon: "🎨", color: "#7209b7" },
};

const RATE_PER_SECOND = 0.0008;
const BUDGET_CAP      = 5.00;
const TRIGGER_LIMIT   = 4.80;
const REFILL_AMOUNT   = 3.00;
const TICK_MS         = 100; // 10 ticks / second → smoother UI

// ─────────────────────────────────────────────
// OPTIMISED HOOK  (core logic)
// ─────────────────────────────────────────────
const AGENTS_ORDER = ["alex", "luna", "kai"];

function useAgentWorkspaceLogic() {
  const [sessionBalance,    setSessionBalance]    = useState(BUDGET_CAP);
  const [totalConsumed,     setTotalConsumed]     = useState(0);
  const [activeAgent,       setActiveAgentState]  = useState(null);
  const [isWaitingForFunds, setIsWaitingForFunds] = useState(false);
  const [agentBalances,     setAgentBalances]     = useState({ alex: 0, luna: 0, kai: 0 });
  const [history,           setHistory]           = useState([]);
  const [walletConnected,   setWalletConnected]   = useState(false);
  const [kaiFinished,       setKaiFinished]       = useState(false);

  // Keep mutable refs so the interval closure never captures stale values
  const activeAgentRef  = useRef(activeAgent);
  const balanceRef      = useRef(sessionBalance);
  const consumedRef     = useRef(totalConsumed);
  const waitingRef      = useRef(isWaitingForFunds);

  useEffect(() => { activeAgentRef.current  = activeAgent;       }, [activeAgent]);
  useEffect(() => { balanceRef.current      = sessionBalance;    }, [sessionBalance]);
  useEffect(() => { consumedRef.current     = totalConsumed;     }, [totalConsumed]);
  useEffect(() => { waitingRef.current      = isWaitingForFunds; }, [isWaitingForFunds]);

  // Kai finish simulation — sau 8s tự đánh dấu xong
  useEffect(() => {
    if (activeAgent === "kai") {
      const t = setTimeout(() => {
        setKaiFinished(true);
        setActiveAgentState(null);
      }, 8000);
      return () => clearTimeout(t);
    }
  }, [activeAgent]);

  // Single interval — no re-creation on every state change
  useEffect(() => {
    const tick = RATE_PER_SECOND / (1000 / TICK_MS);

    const id = setInterval(() => {
      if (!activeAgentRef.current || waitingRef.current) return;

      const nextConsumed = consumedRef.current + tick;
      const nextBalance  = Math.max(0, balanceRef.current - tick);

      // --- Trigger: balance gần cạn ---
      if (nextBalance <= 0.05 && !waitingRef.current) {
        setIsWaitingForFunds(true);
        setActiveAgentState(null);
        setHistory(h => [...h, {
          ts: Date.now(),
          msg: `⚠️ Budget cap reached — session paused`,
          type: "warn",
        }]);
        return;
      }

      consumedRef.current = nextConsumed;
      balanceRef.current  = nextBalance;

      setTotalConsumed(nextConsumed);
      setSessionBalance(nextBalance);
      setAgentBalances(prev => ({
        ...prev,
        [activeAgentRef.current]: prev[activeAgentRef.current] + tick,
      }));
    }, TICK_MS);

    return () => clearInterval(id);
  }, []); // stable — runs once

  // ── Public API ────────────────────────────────────────────────────────────

  // setActiveAgent: đặt agent bất kỳ (dùng từ ControlPanel sau initEscrow)
  const setActiveAgent = useCallback((id) => {
    setActiveAgentState(id);
    if (id) setIsWaitingForFunds(false);
  }, []);

  // activateAgent: toggle agent (dùng từ AgentCard click)
  const activateAgent = useCallback((id) => {
    if (waitingRef.current) return;
    setActiveAgentState(prev => {
      const next = prev === id ? null : id;
      if (next) {
        setHistory(h => [...h, {
          ts: Date.now(),
          msg: `▶ ${AGENT_META[id].label} (${AGENT_META[id].role}) activated`,
          type: "info",
        }]);
      }
      return next;
    });
  }, []);

  // moveToNextAgent: chuyển sang agent kế tiếp trong workflow
  const moveToNextAgent = useCallback(() => {
    const current = activeAgentRef.current;
    const idx  = AGENTS_ORDER.indexOf(current);
    const next = idx < AGENTS_ORDER.length - 1 ? AGENTS_ORDER[idx + 1] : null;
    setActiveAgentState(next);
    if (next) setIsWaitingForFunds(false);
  }, []);

  const oneClickRefill = useCallback(() => {
    const resumeAgent = activeAgentRef.current ?? "alex";
    setSessionBalance(prev => prev + REFILL_AMOUNT);
    setIsWaitingForFunds(false);
    setActiveAgentState(resumeAgent);
    setHistory(h => [...h, {
      ts: Date.now(),
      msg: `💳 Refilled +$${REFILL_AMOUNT.toFixed(2)} — ${AGENT_META[resumeAgent].label} resumed`,
      type: "success",
    }]);
  }, []);

  // connectWallet: gọi từ ControlPanel sau khi MetaMask kết nối thành công
  const connectWallet = useCallback(() => {
    setWalletConnected(true);
    // Đặt initial balance nếu chưa có session thật
    setSessionBalance(prev => (prev === BUDGET_CAP ? BUDGET_CAP : prev));
  }, []);

  const resetSession = useCallback(() => {
    setSessionBalance(BUDGET_CAP);
    setTotalConsumed(0);
    setAgentBalances({ alex: 0, luna: 0, kai: 0 });
    setActiveAgentState(null);
    setIsWaitingForFunds(false);
    setKaiFinished(false);
    setHistory([{ ts: Date.now(), msg: "🔄 Session reset", type: "info" }]);
  }, []);

  return {
    sessionBalance,
    totalConsumed,
    agentBalances,
    activeAgent,
    isWaitingForFunds,
    history,
    walletConnected,
    kaiFinished,
    // callbacks
    activateAgent,
    setActiveAgent,
    moveToNextAgent,
    oneClickRefill,
    connectWallet,
    resetSession,
    // constants
    RATE_PER_SECOND,
    BUDGET_CAP,
    TRIGGER_LIMIT,
  };
}

// ─────────────────────────────────────────────
// CONTEXT
// ─────────────────────────────────────────────
const AgentWorkspaceContext = createContext(null);

function AgentWorkspaceProvider({ children }) {
  const value = useAgentWorkspaceLogic();
  return (
    <AgentWorkspaceContext.Provider value={value}>
      {children}
    </AgentWorkspaceContext.Provider>
  );
}

function useAgentWorkspace() {
  const ctx = useContext(AgentWorkspaceContext);
  if (!ctx) throw new Error("useAgentWorkspace must be used within AgentWorkspaceProvider");
  return ctx;
}

// ─────────────────────────────────────────────
// UI HELPERS
// ─────────────────────────────────────────────
function fmt(n) {
  return n.toFixed(4);
}
function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString("en-GB", { hour12: false });
}
function pct(val, cap) {
  return Math.min(100, (val / cap) * 100);
}

// ─────────────────────────────────────────────
// COMPONENTS
// ─────────────────────────────────────────────

function GlobalStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Exo+2:wght@300;400;600;700&display=swap');

      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

      body {
        background: #040811;
        color: #c8d8f0;
        font-family: 'Exo 2', sans-serif;
        min-height: 100vh;
      }

      :root {
        --cyan:   #00f5d4;
        --pink:   #f72585;
        --purple: #7209b7;
        --yellow: #ffe94e;
        --bg0:    #040811;
        --bg1:    #080f1e;
        --bg2:    #0d1a30;
        --border: rgba(0,245,212,.18);
        --mono:   'Share Tech Mono', monospace;
      }

      .workspace {
        max-width: 980px;
        margin: 0 auto;
        padding: 24px 20px 48px;
      }

      /* ── HEADER ─────────────────────────────── */
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 28px;
        gap: 12px;
        flex-wrap: wrap;
      }
      .header-brand {
        display: flex;
        align-items: baseline;
        gap: 10px;
      }
      .header-brand h1 {
        font-size: 1.45rem;
        font-weight: 700;
        letter-spacing: .06em;
        color: var(--cyan);
        text-shadow: 0 0 18px rgba(0,245,212,.55);
      }
      .badge {
        font-family: var(--mono);
        font-size: .65rem;
        padding: 2px 7px;
        border-radius: 3px;
        background: rgba(0,245,212,.12);
        color: var(--cyan);
        border: 1px solid var(--border);
        letter-spacing: .08em;
      }
      .btn-reset {
        font-family: var(--mono);
        font-size: .7rem;
        background: transparent;
        color: rgba(200,216,240,.4);
        border: 1px solid rgba(200,216,240,.15);
        padding: 5px 14px;
        border-radius: 4px;
        cursor: pointer;
        letter-spacing: .05em;
        transition: all .2s;
      }
      .btn-reset:hover { color: var(--cyan); border-color: var(--cyan); }

      /* ── BALANCE BAR ─────────────────────────── */
      .balance-panel {
        background: var(--bg1);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 18px 22px;
        margin-bottom: 20px;
        position: relative;
        overflow: hidden;
      }
      .balance-panel::before {
        content: '';
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 2px;
        background: linear-gradient(90deg, var(--cyan), var(--pink), var(--purple));
      }
      .balance-grid {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 16px;
        margin-bottom: 14px;
      }
      .stat-block { display: flex; flex-direction: column; gap: 3px; }
      .stat-label {
        font-family: var(--mono);
        font-size: .62rem;
        letter-spacing: .1em;
        color: rgba(200,216,240,.45);
        text-transform: uppercase;
      }
      .stat-value {
        font-family: var(--mono);
        font-size: 1.35rem;
        font-weight: 400;
        color: var(--cyan);
        text-shadow: 0 0 10px rgba(0,245,212,.4);
        transition: color .15s;
      }
      .stat-value.warn { color: var(--yellow); text-shadow: 0 0 10px rgba(255,233,78,.4); }
      .stat-value.crit { color: var(--pink);   text-shadow: 0 0 10px rgba(247,37,133,.5); animation: pulse-crit 1s infinite; }

      @keyframes pulse-crit {
        0%, 100% { opacity: 1; }
        50%       { opacity: .6; }
      }

      .meter-bar {
        width: 100%;
        height: 6px;
        background: rgba(200,216,240,.08);
        border-radius: 99px;
        overflow: hidden;
      }
      .meter-fill {
        height: 100%;
        border-radius: 99px;
        transition: width .1s linear, background .3s;
      }

      /* ── AGENTS GRID ─────────────────────────── */
      .agents-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
        margin-bottom: 20px;
      }
      @media (max-width: 600px) { .agents-grid { grid-template-columns: 1fr; } }

      .agent-card {
        background: var(--bg1);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 16px 18px;
        cursor: pointer;
        position: relative;
        overflow: hidden;
        transition: border-color .2s, box-shadow .2s, transform .12s;
        user-select: none;
      }
      .agent-card:hover { transform: translateY(-2px); }
      .agent-card.active {
        border-color: var(--agent-color);
        box-shadow: 0 0 22px color-mix(in srgb, var(--agent-color) 30%, transparent);
      }
      .agent-card.disabled { opacity: .45; cursor: not-allowed; }

      .agent-card-glow {
        position: absolute;
        inset: 0;
        opacity: 0;
        transition: opacity .25s;
        pointer-events: none;
      }
      .agent-card.active .agent-card-glow { opacity: 1; }

      .agent-header {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 12px;
      }
      .agent-icon { font-size: 1.4rem; line-height: 1; }
      .agent-name { font-size: .95rem; font-weight: 600; color: #e0eaf8; }
      .agent-role { font-family: var(--mono); font-size: .6rem; color: rgba(200,216,240,.4); letter-spacing: .08em; }

      .agent-status-dot {
        width: 7px; height: 7px;
        border-radius: 50%;
        background: rgba(200,216,240,.2);
        margin-left: auto;
        transition: background .2s, box-shadow .2s;
      }
      .agent-card.active .agent-status-dot {
        background: var(--agent-color);
        box-shadow: 0 0 8px var(--agent-color);
        animation: blink-dot .8s infinite;
      }
      @keyframes blink-dot { 50% { opacity: .4; } }

      .agent-balance {
        font-family: var(--mono);
        font-size: 1.0rem;
        color: var(--agent-color);
        text-shadow: 0 0 8px color-mix(in srgb, var(--agent-color) 40%, transparent);
        margin-bottom: 8px;
      }
      .agent-bar { margin-bottom: 4px; }

      .agent-pct {
        font-family: var(--mono);
        font-size: .6rem;
        color: rgba(200,216,240,.3);
        text-align: right;
      }

      /* ── PAUSED OVERLAY ──────────────────────── */
      .paused-overlay {
        background: linear-gradient(135deg, rgba(247,37,133,.12), rgba(114,9,183,.12));
        border: 1px solid var(--pink);
        border-radius: 10px;
        padding: 20px 24px;
        margin-bottom: 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
        animation: fade-in .3s ease;
      }
      @keyframes fade-in { from { opacity: 0; transform: translateY(6px); } }

      .paused-text h2 {
        font-size: 1rem;
        font-weight: 700;
        color: var(--pink);
        margin-bottom: 4px;
      }
      .paused-text p {
        font-family: var(--mono);
        font-size: .72rem;
        color: rgba(200,216,240,.5);
      }
      .btn-refill {
        font-family: var(--mono);
        font-size: .8rem;
        font-weight: 600;
        letter-spacing: .06em;
        background: linear-gradient(135deg, var(--cyan), #00b4d8);
        color: #040811;
        border: none;
        padding: 10px 22px;
        border-radius: 6px;
        cursor: pointer;
        white-space: nowrap;
        transition: transform .15s, box-shadow .15s;
        box-shadow: 0 0 20px rgba(0,245,212,.35);
      }
      .btn-refill:hover { transform: scale(1.04); box-shadow: 0 0 28px rgba(0,245,212,.55); }

      /* ── LOG TERMINAL ────────────────────────── */
      .terminal {
        background: var(--bg1);
        border: 1px solid var(--border);
        border-radius: 10px;
        overflow: hidden;
      }
      .terminal-header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 9px 16px;
        background: var(--bg2);
        border-bottom: 1px solid var(--border);
      }
      .terminal-dot {
        width: 9px; height: 9px;
        border-radius: 50%;
      }
      .terminal-title {
        font-family: var(--mono);
        font-size: .65rem;
        letter-spacing: .1em;
        color: rgba(200,216,240,.4);
        margin-left: 4px;
      }
      .terminal-body {
        padding: 12px 16px;
        max-height: 180px;
        overflow-y: auto;
        display: flex;
        flex-direction: column-reverse;
        gap: 4px;
      }
      .log-line {
        font-family: var(--mono);
        font-size: .7rem;
        line-height: 1.5;
        display: flex;
        gap: 10px;
        animation: log-in .2s ease;
      }
      @keyframes log-in { from { opacity: 0; transform: translateX(-6px); } }
      .log-ts { color: rgba(200,216,240,.25); flex-shrink: 0; }
      .log-msg.info    { color: rgba(200,216,240,.7); }
      .log-msg.warn    { color: var(--yellow); }
      .log-msg.success { color: var(--cyan); }

      /* ── RATE TICKER ─────────────────────────── */
      .rate-ticker {
        font-family: var(--mono);
        font-size: .62rem;
        color: rgba(200,216,240,.3);
        text-align: center;
        margin-top: 12px;
        letter-spacing: .06em;
      }
      .rate-ticker span { color: var(--cyan); }
    `}</style>
  );
}

// ── Balance Panel ─────────────────────────────
function BalancePanel() {
  const { sessionBalance, totalConsumed, BUDGET_CAP, TRIGGER_LIMIT } = useAgentWorkspace();

  const consumed = totalConsumed;
  const remaining = sessionBalance;
  const consumedPct = pct(consumed, BUDGET_CAP);

  const isWarn = consumedPct >= 70;
  const isCrit = consumedPct >= (TRIGGER_LIMIT / BUDGET_CAP * 100);

  const meterColor = isCrit
    ? "linear-gradient(90deg,#f72585,#b5179e)"
    : isWarn
    ? "linear-gradient(90deg,#ffe94e,#f72585)"
    : "linear-gradient(90deg,#00f5d4,#00b4d8)";

  const valClass = isCrit ? "crit" : isWarn ? "warn" : "";

  return (
    <div className="balance-panel">
      <div className="balance-grid">
        <div className="stat-block">
          <span className="stat-label">Session Balance</span>
          <span className={`stat-value ${valClass}`}>${fmt(remaining)}</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Total Consumed</span>
          <span className="stat-value" style={{ color: "#a8b8d0" }}>${fmt(consumed)}</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Budget Cap</span>
          <span className="stat-value" style={{ color: "rgba(200,216,240,.35)" }}>${BUDGET_CAP.toFixed(2)}</span>
        </div>
      </div>
      <div className="meter-bar">
        <div
          className="meter-fill"
          style={{ width: `${consumedPct}%`, background: meterColor }}
        />
      </div>
    </div>
  );
}

// ── Agent Card ────────────────────────────────
function AgentCard({ id }) {
  const { agentBalances, totalConsumed, activeAgent, isWaitingForFunds, activateAgent, BUDGET_CAP } = useAgentWorkspace();
  const meta = AGENT_META[id];
  const balance = agentBalances[id];
  const share = totalConsumed > 0 ? pct(balance, totalConsumed) : 0;
  const budgetShare = pct(balance, BUDGET_CAP);
  const isActive = activeAgent === id;
  const isDisabled = isWaitingForFunds;

  return (
    <div
      className={`agent-card ${isActive ? "active" : ""} ${isDisabled ? "disabled" : ""}`}
      style={{ "--agent-color": meta.color }}
      onClick={() => !isDisabled && activateAgent(id)}
    >
      <div
        className="agent-card-glow"
        style={{
          background: `radial-gradient(ellipse at 50% 0%, color-mix(in srgb, ${meta.color} 15%, transparent), transparent 70%)`,
        }}
      />
      <div className="agent-header">
        <span className="agent-icon">{meta.icon}</span>
        <div>
          <div className="agent-name">{meta.label}</div>
          <div className="agent-role">{meta.role}</div>
        </div>
        <div className="agent-status-dot" />
      </div>
      <div className="agent-balance">${fmt(balance)}</div>
      <div className="agent-bar meter-bar">
        <div
          className="meter-fill"
          style={{ width: `${budgetShare}%`, background: meta.color, opacity: .85 }}
        />
      </div>
      <div className="agent-pct">{share.toFixed(1)}% of total</div>
    </div>
  );
}

// ── Paused Overlay ────────────────────────────
function PausedBanner() {
  const { isWaitingForFunds, oneClickRefill } = useAgentWorkspace();
  if (!isWaitingForFunds) return null;
  return (
    <div className="paused-overlay">
      <div className="paused-text">
        <h2>⚠ Session Paused — Funds Required</h2>
        <p>Budget cap reached ($4.80). One-click refill to resume immediately.</p>
      </div>
      <button className="btn-refill" onClick={oneClickRefill}>
        ⚡ Refill +$3.00
      </button>
    </div>
  );
}

// ── Log Terminal ──────────────────────────────
function Terminal() {
  const { history, activeAgent, RATE_PER_SECOND } = useAgentWorkspace();
  return (
    <div className="terminal">
      <div className="terminal-header">
        <div className="terminal-dot" style={{ background: "#f72585" }} />
        <div className="terminal-dot" style={{ background: "#ffe94e" }} />
        <div className="terminal-dot" style={{ background: "#00f5d4" }} />
        <span className="terminal-title">ARC NETWORK — AGENT LOG</span>
      </div>
      <div className="terminal-body">
        {history.length === 0 && (
          <div className="log-line">
            <span className="log-ts">--:--:--</span>
            <span className="log-msg info">Workspace ready. Select an agent to begin billing.</span>
          </div>
        )}
        {[...history].reverse().map((entry, i) => (
          <div className="log-line" key={i}>
            <span className="log-ts">{fmtTime(entry.ts)}</span>
            <span className={`log-msg ${entry.type}`}>{entry.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────
function WorkspaceDashboard() {
  const { resetSession, activeAgent, RATE_PER_SECOND } = useAgentWorkspace();
  return (
    <div className="workspace">
      <GlobalStyles />

      <div className="header">
        <div className="header-brand">
          <h1>AI CO-WORKING SPACE</h1>
          <span className="badge">ARC NETWORK</span>
        </div>
        <button className="btn-reset" onClick={resetSession}>⟳ RESET SESSION</button>
      </div>

      <BalancePanel />
      <PausedBanner />

      <div className="agents-grid">
        {AGENT_IDS.map(id => <AgentCard key={id} id={id} />)}
      </div>

      <Terminal />

      <div className="rate-ticker">
        Billing rate: <span>${RATE_PER_SECOND.toFixed(4)}/sec</span> per agent &nbsp;·&nbsp;
        Active: <span>{activeAgent ? AGENT_META[activeAgent].label : "—"}</span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// NAMED EXPORTS — dùng trong Dashboard.jsx & App.jsx
// ─────────────────────────────────────────────
export { AgentWorkspaceProvider, useAgentWorkspace, AGENT_META, AGENT_IDS };

// Default export giữ nguyên để không phá các import cũ
export default function App() {
  return (
    <AgentWorkspaceProvider>
      <WorkspaceDashboard />
    </AgentWorkspaceProvider>
  );
}
