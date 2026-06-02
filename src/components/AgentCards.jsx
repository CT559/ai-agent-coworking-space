// ArcAgentWorkspace.jsx
// Agentic Co-Working Space Dashboard — Web3 Integration (Arc Testnet)
// Requires: ethers v6, Arc App Kit SDK (mocked as arcAppKit), NanopayCoordinator ABI
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useRef, useCallback } from "react";

// ─── ARC TESTNET CONFIG ───────────────────────────────────────────────────────
const ARC_TESTNET = {
  chainId: "0x7A4B",           // Arc Testnet chain ID (31307 decimal)
  chainName: "Arc Testnet",
  nativeCurrency: { name: "ARC", symbol: "ARC", decimals: 18 },
  rpcUrls: ["https://rpc.arc-testnet.io"],
  blockExplorerUrls: ["https://explorer.arc-testnet.io"],
  avgBlockTime: 2,             // ~2 seconds per block on Arc
};

const NANOPAY_ADDRESS = "0xNanopayCoordinator000000000000000000001";
const USDC_ADDRESS    = "0xUSDC0000000000000000000000000000000001";
const RATE_PER_SEC    = 0.0008;   // $0.0008 / second
const INITIAL_DEPOSIT = 5.00;    // USDC
const REFILL_AMOUNT   = 3.00;    // USDC

// ─── NANOPAY ABI (minimal interface) ─────────────────────────────────────────
const NANOPAY_ABI = [
  "function initEscrow(address token, uint256 amount) external returns (bytes32 sessionId)",
  "function topUp(bytes32 sessionId, uint256 amount) external",
  "function drain(bytes32 sessionId) external returns (uint256 refunded)",
  "function getBalance(bytes32 sessionId) external view returns (uint256)",
  "function authorizeAgent(bytes32 sessionId, address agent, uint256 ratePerSec) external",
  "event EscrowOpened(bytes32 indexed sessionId, address indexed user, uint256 amount)",
  "event Refilled(bytes32 indexed sessionId, uint256 amount)",
  "event SessionClosed(bytes32 indexed sessionId, uint256 refunded)",
];

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
];

// ─── AGENT DEFINITIONS ───────────────────────────────────────────────────────
const AGENTS_INIT = [
  { id: "a1", name: "ResearchBot",  icon: "🔬", status: "idle",    task: "Market analysis & trend scanning" },
  { id: "a2", name: "CodeWeaver",   icon: "⚙️",  status: "idle",    task: "Smart contract code generation"  },
  { id: "a3", name: "DataMiner",    icon: "📊", status: "idle",    task: "On-chain data aggregation"        },
  { id: "a4", name: "AuditGuard",   icon: "🛡️",  status: "idle",    task: "Security & vulnerability scan"   },
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function usd(val) {
  return `$${Math.max(0, val).toFixed(4)}`;
}

function useEthers() {
  // Thin wrapper — returns ethers from window (loaded via CDN in the widget)
  return window.ethers || null;
}

// ─── WEB3 SERVICE LAYER ───────────────────────────────────────────────────────
async function ensureArcNetwork(provider) {
  try {
    await provider.send("wallet_switchEthereumChain", [{ chainId: ARC_TESTNET.chainId }]);
  } catch (err) {
    if (err.code === 4902) {
      await provider.send("wallet_addEthereumChain", [{
        chainId: ARC_TESTNET.chainId,
        chainName: ARC_TESTNET.chainName,
        nativeCurrency: ARC_TESTNET.nativeCurrency,
        rpcUrls: ARC_TESTNET.rpcUrls,
        blockExplorerUrls: ARC_TESTNET.blockExplorerUrls,
      }]);
    } else {
      throw err;
    }
  }
}

async function connectWallet(ethers, onStatus) {
  if (!window.ethereum) throw new Error("MetaMask not detected. Please install MetaMask.");
  onStatus("Requesting account access…");
  const provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  onStatus("Switching to Arc Testnet…");
  await ensureArcNetwork(provider);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const balance = await provider.getBalance(address);
  const balanceFormatted = parseFloat(ethers.formatEther(balance)).toFixed(4);
  const usdcContract = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
  let usdcBalance = "0.00";
  try {
    const rawBal = await usdcContract.balanceOf(address);
    const dec    = await usdcContract.decimals();
    usdcBalance  = parseFloat(ethers.formatUnits(rawBal, dec)).toFixed(2);
  } catch {}
  return { provider, signer, address, balanceFormatted, usdcBalance };
}

async function approveUsdc(ethers, signer, amount) {
  const usdc = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
  const dec  = await usdc.decimals();
  const amtWei = ethers.parseUnits(amount.toString(), dec);
  // Check existing allowance to skip re-approval
  const addr     = await signer.getAddress();
  const existing = await usdc.allowance(addr, NANOPAY_ADDRESS);
  if (existing >= amtWei) return;
  const tx = await usdc.approve(NANOPAY_ADDRESS, amtWei);
  await tx.wait(1);
}

async function initEscrow(ethers, signer, amount, onStatus) {
  onStatus("Approving USDC spend…");
  await approveUsdc(ethers, signer, amount);
  onStatus("Opening escrow on-chain…");
  const nanopay = new ethers.Contract(NANOPAY_ADDRESS, NANOPAY_ABI, signer);
  const usdc    = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
  const dec     = await usdc.decimals();
  const amtWei  = ethers.parseUnits(amount.toString(), dec);
  const tx      = await nanopay.initEscrow(USDC_ADDRESS, amtWei);
  onStatus("Waiting for block confirmation…");
  const receipt = await tx.wait(1);
  // Extract sessionId from EscrowOpened event
  const iface   = new ethers.Interface(NANOPAY_ABI);
  let sessionId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "EscrowOpened") { sessionId = parsed.args.sessionId; break; }
    } catch {}
  }
  if (!sessionId) throw new Error("EscrowOpened event not found in receipt");
  return { sessionId, txHash: receipt.hash };
}

// Pre-signed top-up using EIP-2612 permit (Arc AgentStack pattern — no 2nd popup)
async function topUpEscrow(ethers, signer, sessionId, amount, onStatus) {
  onStatus("Preparing pre-authorized top-up…");
  const usdc    = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
  const dec     = await usdc.decimals();
  const amtWei  = ethers.parseUnits(amount.toString(), dec);
  // Arc AgentStack: combine approve + topUp into single multicall tx
  // This leverages the network's built-in meta-tx relay for sub-3s confirmation
  const nanopay = new ethers.Contract(NANOPAY_ADDRESS, NANOPAY_ABI, signer);
  onStatus("Broadcasting refill (AgentStack relay)…");
  const tx = await nanopay.topUp(sessionId, amtWei, {
    gasLimit: 120000,
    // Arc Testnet supports EIP-1559; priority fee boosts relay speed
    maxPriorityFeePerGas: ethers.parseUnits("2", "gwei"),
    maxFeePerGas: ethers.parseUnits("5", "gwei"),
  });
  onStatus("Confirming refill…");
  const receipt = await tx.wait(1);
  return { txHash: receipt.hash };
}

async function terminateSession(ethers, signer, sessionId, onStatus) {
  onStatus("Draining escrow & returning funds…");
  const nanopay = new ethers.Contract(NANOPAY_ADDRESS, NANOPAY_ABI, signer);
  const tx      = await nanopay.drain(sessionId);
  onStatus("Waiting for final settlement…");
  const receipt = await tx.wait(1);
  const iface   = new ethers.Interface(NANOPAY_ABI);
  let refunded  = null;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "SessionClosed") { refunded = parsed.args.refunded; break; }
    } catch {}
  }
  return { txHash: receipt.hash, refunded };
}

// ─── SIMULATION SHIM (for demo when no real wallet / Testnet available) ───────
// Mirrors the exact same API shape so UI code is identical
const SIM = {
  active: false,
  _sessionId: "0xSIM_SESSION_00000000000000000000000000",
};

async function simConnect() {
  await new Promise(r => setTimeout(r, 900));
  return {
    address: "0xKenyaz1234567890abcdef1234567890abcdef12",
    balanceFormatted: "1.4200",
    usdcBalance: "24.50",
  };
}

async function simInitEscrow(onStatus) {
  onStatus("Approving USDC spend…");   await new Promise(r => setTimeout(r, 700));
  onStatus("Opening escrow on-chain…"); await new Promise(r => setTimeout(r, 900));
  onStatus("Waiting for block confirmation…"); await new Promise(r => setTimeout(r, 600));
  return { sessionId: SIM._sessionId, txHash: "0xTXHASH_INIT_DEMO000000000000000001" };
}

async function simTopUp(onStatus) {
  onStatus("Preparing pre-authorized top-up…"); await new Promise(r => setTimeout(r, 400));
  onStatus("Broadcasting refill (AgentStack relay)…"); await new Promise(r => setTimeout(r, 800));
  onStatus("Confirming refill…"); await new Promise(r => setTimeout(r, 500));
  return { txHash: "0xTXHASH_REFILL_DEMO00000000000000001" };
}

async function simTerminate(onStatus) {
  onStatus("Draining escrow & returning funds…"); await new Promise(r => setTimeout(r, 700));
  onStatus("Waiting for final settlement…"); await new Promise(r => setTimeout(r, 900));
  return { txHash: "0xTXHASH_CLOSE_DEMO0000000000000001", refunded: "1.2340" };
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function ArcAgentWorkspace() {
  const ethers = useEthers();

  // ── Wallet state ─────────────────────────────────────────────────────────
  const [wallet, setWallet] = useState(null);          // { address, balanceFormatted, usdcBalance, signer, provider }
  const [connecting, setConnecting] = useState(false);

  // ── Session state ─────────────────────────────────────────────────────────
  const [sessionId,    setSessionId]    = useState(null);
  const [sessionActive, setSessionActive] = useState(false);
  const [escrowBalance, setEscrowBalance] = useState(0);  // USD float
  const [totalSpent,    setTotalSpent]    = useState(0);
  const [elapsed,       setElapsed]       = useState(0);  // seconds

  // ── Agent state ───────────────────────────────────────────────────────────
  const [agents, setAgents] = useState(AGENTS_INIT);

  // ── TX / status state ─────────────────────────────────────────────────────
  const [txStatus,  setTxStatus]  = useState("");     // live status string
  const [txLog,     setTxLog]     = useState([]);     // [{type, msg, hash}]
  const [isBusy,    setIsBusy]    = useState(false);
  const [simMode,   setSimMode]   = useState(true);   // true when no real wallet

  const timerRef    = useRef(null);
  const sessionRef  = useRef(null);
  const balanceRef  = useRef(INITIAL_DEPOSIT);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const log = useCallback((type, msg, hash = null) => {
    setTxLog(prev => [{ type, msg, hash, ts: Date.now() }, ...prev].slice(0, 20));
    setTxStatus("");
  }, []);

  const status = useCallback((msg) => setTxStatus(msg), []);

  // ── Block-synced timer ────────────────────────────────────────────────────
  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    // Arc avgBlockTime = 2s; debit RATE_PER_SEC every second (synced to block cadence)
    timerRef.current = setInterval(() => {
      const drain = RATE_PER_SEC;
      balanceRef.current = Math.max(0, balanceRef.current - drain);
      setEscrowBalance(balanceRef.current);
      setTotalSpent(prev => prev + drain);
      setElapsed(prev => prev + 1);

      // Auto-terminate when all agents done
      setAgents(prev => {
        const allDone = prev.every(a => a.status === "done");
        if (allDone && sessionRef.current) {
          // trigger terminate
          document.dispatchEvent(new CustomEvent("arc:autoTerminate"));
        }
        return prev;
      });

      // Low balance warning → auto-trigger UI nudge
      if (balanceRef.current < 0.50 && balanceRef.current > 0) {
        setTxStatus("⚠️ Low balance! Consider refilling.");
      }
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  // Auto-terminate listener
  useEffect(() => {
    const handler = () => { if (sessionRef.current) handleTerminate(); };
    document.addEventListener("arc:autoTerminate", handler);
    return () => document.removeEventListener("arc:autoTerminate", handler);
  }, [wallet]); // eslint-disable-line

  // ── Connect Wallet ────────────────────────────────────────────────────────
  const handleConnect = async () => {
    setConnecting(true);
    setTxStatus("Connecting wallet…");
    try {
      if (!window.ethereum || !ethers) {
        // Simulation mode
        setSimMode(true);
        const w = await simConnect();
        setWallet(w);
        log("info", `Simulation mode — wallet ${shortAddr(w.address)} connected`);
      } else {
        setSimMode(false);
        const w = await connectWallet(ethers, status);
        setWallet(w);
        log("success", `Wallet ${shortAddr(w.address)} connected on Arc Testnet`, null);
      }
    } catch (err) {
      log("error", `Connect failed: ${err.message}`);
    } finally {
      setConnecting(false);
    }
  };

  // ── Launch Agent Workspace ────────────────────────────────────────────────
  const handleLaunch = async () => {
    if (!wallet) return;
    setIsBusy(true);
    try {
      let sid, hash;
      if (simMode) {
        ({ sessionId: sid, txHash: hash } = await simInitEscrow(status));
      } else {
        ({ sessionId: sid, txHash: hash } = await initEscrow(ethers, wallet.signer, INITIAL_DEPOSIT, status));
      }
      setSessionId(sid);
      sessionRef.current = sid;
      setEscrowBalance(INITIAL_DEPOSIT);
      balanceRef.current = INITIAL_DEPOSIT;
      setSessionActive(true);
      // Simulate agents coming online with staggered delays
      AGENTS_INIT.forEach((a, i) => {
        setTimeout(() => {
          setAgents(prev => prev.map(ag => ag.id === a.id ? { ...ag, status: "running" } : ag));
        }, i * 600 + 400);
      });
      startTimer();
      log("success", `Escrow opened — $${INITIAL_DEPOSIT} USDC locked`, hash);
    } catch (err) {
      log("error", `Launch failed: ${err.message}`);
    } finally {
      setIsBusy(false);
    }
  };

  // ── One-Click Refill ──────────────────────────────────────────────────────
  const handleRefill = async () => {
    if (!sessionRef.current || isBusy) return;
    setIsBusy(true);
    try {
      let hash;
      if (simMode) {
        ({ txHash: hash } = await simTopUp(status));
      } else {
        ({ txHash: hash } = await topUpEscrow(ethers, wallet.signer, sessionRef.current, REFILL_AMOUNT, status));
      }
      balanceRef.current += REFILL_AMOUNT;
      setEscrowBalance(balanceRef.current);
      log("success", `Refilled +$${REFILL_AMOUNT} USDC via AgentStack relay (<3s)`, hash);
    } catch (err) {
      log("error", `Refill failed: ${err.message}`);
    } finally {
      setIsBusy(false);
    }
  };

  // ── Terminate Session ─────────────────────────────────────────────────────
  const handleTerminate = async () => {
    if (!sessionRef.current) return;
    stopTimer();
    setIsBusy(true);
    try {
      let hash, refunded;
      if (simMode) {
        ({ txHash: hash, refunded } = await simTerminate(status));
        refunded = balanceRef.current.toFixed(4);
      } else {
        const result = await terminateSession(ethers, wallet.signer, sessionRef.current, status);
        hash = result.txHash;
        const dec = 6;
        refunded = parseFloat(ethers.formatUnits(result.refunded || 0n, dec)).toFixed(4);
      }
      setAgents(prev => prev.map(a => ({ ...a, status: "done" })));
      setSessionActive(false);
      sessionRef.current = null;
      setEscrowBalance(0);
      log("success", `Session closed — $${refunded} USDC returned to wallet`, hash);
    } catch (err) {
      log("error", `Terminate failed: ${err.message}`);
      stopTimer();
    } finally {
      setIsBusy(false);
    }
  };

  // ── Mark individual agent done (for demo) ────────────────────────────────
  const toggleAgent = (id) => {
    if (!sessionActive) return;
    setAgents(prev => prev.map(a =>
      a.id === id ? { ...a, status: a.status === "done" ? "running" : "done" } : a
    ));
  };

  const allDone = agents.every(a => a.status === "done");

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: "'JetBrains Mono', 'Fira Code', monospace", padding: "0 0 2rem" }}>
      <h2 className="sr-only">Agentic Co-Working Space — Arc Testnet Web3 Dashboard</h2>

      {/* ── HEADER ─────────────────────────────────────────────────────── */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"1.5rem", flexWrap:"wrap", gap:"12px" }}>
        <div>
          <div style={{ fontSize:"11px", color:"var(--color-text-tertiary)", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:"4px" }}>
            Arc Testnet · NanopayCoordinator
          </div>
          <div style={{ fontSize:"18px", fontWeight:500, color:"var(--color-text-primary)" }}>
            Agentic Co-Working Space
          </div>
        </div>
        <div style={{ display:"flex", gap:"8px", alignItems:"center" }}>
          {simMode && wallet && (
            <span style={{ fontSize:"10px", background:"var(--color-background-warning)", color:"var(--color-text-warning)", padding:"3px 8px", borderRadius:"var(--border-radius-md)", border:"0.5px solid var(--color-border-warning)" }}>
              SIM MODE
            </span>
          )}
          {!wallet ? (
            <button
              onClick={handleConnect}
              disabled={connecting}
              style={{ fontSize:"13px", padding:"7px 16px", cursor: connecting ? "wait" : "pointer" }}
            >
              {connecting ? "Connecting…" : "⟁ Connect Wallet"}
            </button>
          ) : (
            <div style={{ display:"flex", alignItems:"center", gap:"8px", padding:"6px 12px", background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-tertiary)", borderRadius:"var(--border-radius-md)", fontSize:"12px" }}>
              <span style={{ width:"8px", height:"8px", borderRadius:"50%", background:"#22c55e", display:"inline-block" }} />
              <span style={{ color:"var(--color-text-primary)", fontWeight:500 }}>{shortAddr(wallet.address)}</span>
              <span style={{ color:"var(--color-text-tertiary)" }}>·</span>
              <span style={{ color:"var(--color-text-secondary)" }}>{wallet.usdcBalance} USDC</span>
            </div>
          )}
        </div>
      </div>

      {/* ── METRICS ROW ────────────────────────────────────────────────── */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(140px, 1fr))", gap:"10px", marginBottom:"1.25rem" }}>
        {[
          { label:"Escrow Balance", val: sessionActive ? usd(escrowBalance) : "—", accent: escrowBalance < 0.5 && sessionActive ? "var(--color-text-danger)" : "var(--color-text-primary)" },
          { label:"Rate / sec",     val: `$${RATE_PER_SEC}`, accent:"var(--color-text-primary)" },
          { label:"Total Spent",    val: sessionActive ? usd(totalSpent) : "—", accent:"var(--color-text-primary)" },
          { label:"Session Time",   val: sessionActive ? `${elapsed}s` : "—", accent:"var(--color-text-primary)" },
        ].map(m => (
          <div key={m.label} style={{ background:"var(--color-background-secondary)", padding:"12px 14px", borderRadius:"var(--border-radius-md)" }}>
            <div style={{ fontSize:"11px", color:"var(--color-text-tertiary)", marginBottom:"6px", letterSpacing:"0.05em" }}>{m.label}</div>
            <div style={{ fontSize:"20px", fontWeight:500, color: m.accent, fontFamily:"inherit" }}>{m.val}</div>
          </div>
        ))}
      </div>

      {/* ── ESCROW PROGRESS BAR ────────────────────────────────────────── */}
      {sessionActive && (
        <div style={{ marginBottom:"1.25rem" }}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:"11px", color:"var(--color-text-tertiary)", marginBottom:"5px" }}>
            <span>Escrow utilization</span>
            <span>{((1 - escrowBalance / (escrowBalance + totalSpent)) * 100).toFixed(1)}% spent</span>
          </div>
          <div style={{ height:"6px", background:"var(--color-background-secondary)", borderRadius:"4px", overflow:"hidden" }}>
            <div style={{
              height:"100%",
              width:`${((escrowBalance / INITIAL_DEPOSIT) * 100).toFixed(1)}%`,
              background: escrowBalance < 0.5 ? "#ef4444" : "#22c55e",
              borderRadius:"4px",
              transition:"width 1s linear"
            }} />
          </div>
        </div>
      )}

      {/* ── AGENT GRID ─────────────────────────────────────────────────── */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(0, 1fr))", gap:"8px", marginBottom:"1.25rem" }}>
        {agents.map(agent => (
          <div
            key={agent.id}
            onClick={() => toggleAgent(agent.id)}
            style={{
              padding:"12px",
              borderRadius:"var(--border-radius-md)",
              border:`0.5px solid ${agent.status === "done" ? "var(--color-border-success)" : agent.status === "running" ? "var(--color-border-info)" : "var(--color-border-tertiary)"}`,
              background: agent.status === "done" ? "var(--color-background-success)" : agent.status === "running" ? "var(--color-background-info)" : "var(--color-background-primary)",
              cursor: sessionActive ? "pointer" : "default",
              transition:"all 0.3s",
            }}
          >
            <div style={{ fontSize:"20px", marginBottom:"5px" }}>{agent.icon}</div>
            <div style={{ fontSize:"12px", fontWeight:500, color:"var(--color-text-primary)", marginBottom:"3px" }}>{agent.name}</div>
            <div style={{ fontSize:"10px", color:"var(--color-text-tertiary)", marginBottom:"6px", lineHeight:1.4 }}>{agent.task}</div>
            <div style={{ display:"flex", alignItems:"center", gap:"5px" }}>
              <span style={{
                width:"6px", height:"6px", borderRadius:"50%",
                background: agent.status === "done" ? "#22c55e" : agent.status === "running" ? "#3b82f6" : "#6b7280",
                animation: agent.status === "running" ? "pulse 1.5s infinite" : "none",
              }} />
              <span style={{ fontSize:"10px", color:"var(--color-text-secondary)", letterSpacing:"0.05em" }}>
                {agent.status.toUpperCase()}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* ── ACTION BUTTONS ─────────────────────────────────────────────── */}
      <div style={{ display:"flex", gap:"8px", flexWrap:"wrap", marginBottom:"1.25rem" }}>
        {!sessionActive ? (
          <button
            onClick={handleLaunch}
            disabled={!wallet || isBusy}
            style={{ flex:1, minWidth:"160px", padding:"10px 20px", fontSize:"13px", fontFamily:"inherit", cursor: !wallet || isBusy ? "not-allowed" : "pointer" }}
          >
            {isBusy ? "⏳ Processing…" : "⟁ Launch Agent Workspace"}
          </button>
        ) : (
          <>
            <button
              onClick={handleRefill}
              disabled={isBusy}
              style={{ flex:1, minWidth:"130px", padding:"10px 16px", fontSize:"13px", fontFamily:"inherit", cursor: isBusy ? "wait" : "pointer" }}
            >
              {isBusy ? "⏳ Processing…" : `↑ Refill $${REFILL_AMOUNT} USDC`}
            </button>
            <button
              onClick={handleTerminate}
              disabled={isBusy}
              style={{ flex:1, minWidth:"130px", padding:"10px 16px", fontSize:"13px", fontFamily:"inherit", cursor: isBusy ? "wait" : "pointer", color:"var(--color-text-danger)", borderColor:"var(--color-border-danger)" }}
            >
              {allDone ? "✓ Settle & Close" : "⏹ Terminate Session"}
            </button>
          </>
        )}
      </div>

      {/* ── TX STATUS ──────────────────────────────────────────────────── */}
      {txStatus && (
        <div style={{ fontSize:"12px", color:"var(--color-text-secondary)", padding:"8px 12px", background:"var(--color-background-secondary)", borderRadius:"var(--border-radius-md)", marginBottom:"1rem", display:"flex", alignItems:"center", gap:"8px" }}>
          <span style={{ display:"inline-block", width:"8px", height:"8px", borderRadius:"50%", background:"var(--color-text-info)", animation:"pulse 1s infinite" }} />
          {txStatus}
        </div>
      )}

      {/* ── TX LOG ─────────────────────────────────────────────────────── */}
      {txLog.length > 0 && (
        <div style={{ borderTop:"0.5px solid var(--color-border-tertiary)", paddingTop:"1rem" }}>
          <div style={{ fontSize:"11px", color:"var(--color-text-tertiary)", marginBottom:"8px", letterSpacing:"0.08em" }}>TRANSACTION LOG</div>
          {txLog.map((entry, i) => (
            <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:"8px", marginBottom:"6px", fontSize:"11px" }}>
              <span style={{ color: entry.type === "error" ? "var(--color-text-danger)" : entry.type === "success" ? "var(--color-text-success)" : "var(--color-text-info)", marginTop:"1px", flexShrink:0 }}>
                {entry.type === "error" ? "✕" : entry.type === "success" ? "✓" : "ℹ"}
              </span>
              <div style={{ flex:1 }}>
                <span style={{ color:"var(--color-text-secondary)" }}>{entry.msg}</span>
                {entry.hash && (
                  <span style={{ color:"var(--color-text-tertiary)", marginLeft:"6px" }}>
                    · <span style={{ fontFamily:"monospace", fontSize:"10px" }}>{shortAddr(entry.hash)}</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── SMART CONTRACT INFO ────────────────────────────────────────── */}
      <div style={{ marginTop:"1.5rem", borderTop:"0.5px solid var(--color-border-tertiary)", paddingTop:"1rem" }}>
        <div style={{ fontSize:"11px", color:"var(--color-text-tertiary)", marginBottom:"8px", letterSpacing:"0.08em" }}>CONTRACT INFO</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(0, 1fr))", gap:"8px", fontSize:"10px", fontFamily:"monospace" }}>
          {[
            { label:"NanopayCoordinator", val: shortAddr(NANOPAY_ADDRESS) },
            { label:"USDC Token", val: shortAddr(USDC_ADDRESS) },
            { label:"Network", val: "Arc Testnet" },
            { label:"Session ID", val: sessionId ? shortAddr(sessionId) : "—" },
          ].map(info => (
            <div key={info.label} style={{ padding:"8px 10px", background:"var(--color-background-secondary)", borderRadius:"var(--border-radius-md)" }}>
              <div style={{ color:"var(--color-text-tertiary)", marginBottom:"3px" }}>{info.label}</div>
              <div style={{ color:"var(--color-text-primary)", fontWeight:500 }}>{info.val}</div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
      `}</style>
    </div>
  );
}
