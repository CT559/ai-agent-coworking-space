// arc-web3-service.js
// Web3 Service Layer — Arc Testnet + NanopayCoordinator
// Compatible với ethers.js v6; có thêm viem adapter ở cuối file
// ─────────────────────────────────────────────────────────────────────────────

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

export const ARC_TESTNET_CONFIG = {
  chainId: 31307,
  chainIdHex: "0x7A4B",
  chainName: "Arc Testnet",
  nativeCurrency: { name: "ARC", symbol: "ARC", decimals: 18 },
  rpcUrls: ["https://rpc.arc-testnet.io"],
  blockExplorerUrls: ["https://explorer.arc-testnet.io"],
  avgBlockTime: 2,
};

export const CONTRACT_ADDRESSES = {
  nanopayCoordinator: "0xNanopayCoordinator000000000000000000001",
  usdc:               "0xUSDC0000000000000000000000000000000001",
};

export const SESSION_PARAMS = {
  initialDepositUsdc:   5.00,
  refillAmountUsdc:     3.00,
  ratePerSecUsdc:       0.0008,
  lowBalanceThreshold:  0.50,
};

// ─── ABIs ─────────────────────────────────────────────────────────────────────

export const NANOPAY_ABI = [
  "function initEscrow(address token, uint256 amount) external returns (bytes32 sessionId)",
  "function topUp(bytes32 sessionId, uint256 amount) external",
  "function drain(bytes32 sessionId) external returns (uint256 refunded)",
  "function authorizeAgent(bytes32 sessionId, address agent, uint256 ratePerSec) external",
  "function getBalance(bytes32 sessionId) external view returns (uint256)",
  "function getSession(bytes32 sessionId) external view returns (address owner, uint256 balance, bool active)",
  "event EscrowOpened(bytes32 indexed sessionId, address indexed user, uint256 amount)",
  "event Refilled(bytes32 indexed sessionId, uint256 amount)",
  "event SessionClosed(bytes32 indexed sessionId, uint256 refunded)",
];

export const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s) external",
  "function nonces(address owner) external view returns (uint256)",
  "function DOMAIN_SEPARATOR() external view returns (bytes32)",
];

// ─── NETWORK SETUP ────────────────────────────────────────────────────────────

export async function ensureArcTestnet(provider) {
  try {
    await provider.send("wallet_switchEthereumChain", [
      { chainId: ARC_TESTNET_CONFIG.chainIdHex }
    ]);
  } catch (err) {
    if (err.code === 4902) {
      await provider.send("wallet_addEthereumChain", [{
        chainId:           ARC_TESTNET_CONFIG.chainIdHex,
        chainName:         ARC_TESTNET_CONFIG.chainName,
        nativeCurrency:    ARC_TESTNET_CONFIG.nativeCurrency,
        rpcUrls:           ARC_TESTNET_CONFIG.rpcUrls,
        blockExplorerUrls: ARC_TESTNET_CONFIG.blockExplorerUrls,
      }]);
    } else {
      throw new Error(`Network switch failed: ${err.message}`);
    }
  }
}

// ─── WALLET CONNECTION ────────────────────────────────────────────────────────

export async function connectArcWallet(ethers, onStatus = () => {}) {
  if (!window.ethereum) {
    throw new Error("MetaMask not detected. Please install the MetaMask browser extension.");
  }
  onStatus("Requesting account access from MetaMask…");
  const provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);

  onStatus("Switching to Arc Testnet…");
  await ensureArcTestnet(provider);

  const signer  = await provider.getSigner();
  const address = await signer.getAddress();

  onStatus("Fetching wallet balances…");
  const arcBal = await provider.getBalance(address);

  let usdcBalance = "0.00";
  try {
    const usdc = new ethers.Contract(CONTRACT_ADDRESSES.usdc, ERC20_ABI, provider);
    const [rawBal, decimals] = await Promise.all([usdc.balanceOf(address), usdc.decimals()]);
    usdcBalance = parseFloat(ethers.formatUnits(rawBal, decimals)).toFixed(2);
  } catch {}

  return {
    provider,
    signer,
    address,
    arcBalance:  parseFloat(ethers.formatEther(arcBal)).toFixed(4),
    usdcBalance,
  };
}

// ─── ESCROW INIT ──────────────────────────────────────────────────────────────

export async function initEscrowSession(ethers, signer, amountUsdc, onStatus = () => {}) {
  const usdcContract = new ethers.Contract(CONTRACT_ADDRESSES.usdc, ERC20_ABI, signer);
  const decimals     = await usdcContract.decimals();
  const amountWei    = ethers.parseUnits(amountUsdc.toString(), decimals);
  const userAddress  = await signer.getAddress();

  onStatus("Checking USDC allowance…");
  const allowance = await usdcContract.allowance(userAddress, CONTRACT_ADDRESSES.nanopayCoordinator);

  if (allowance < amountWei) {
    onStatus("Approving USDC spend (1 of 2)…");
    const approveTx = await usdcContract.approve(CONTRACT_ADDRESSES.nanopayCoordinator, amountWei);
    onStatus("Waiting for approve confirmation…");
    await approveTx.wait(1);
  }

  onStatus("Opening escrow on Arc Testnet (2 of 2)…");
  const nanopay = new ethers.Contract(CONTRACT_ADDRESSES.nanopayCoordinator, NANOPAY_ABI, signer);
  const tx      = await nanopay.initEscrow(CONTRACT_ADDRESSES.usdc, amountWei);

  onStatus("Confirming transaction (block ~2s on Arc)…");
  const receipt = await tx.wait(1);

  const iface   = new ethers.Interface(NANOPAY_ABI);
  let sessionId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "EscrowOpened") { sessionId = parsed.args.sessionId; break; }
    } catch {}
  }
  if (!sessionId) throw new Error("EscrowOpened event not found in receipt");

  return { sessionId, txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// ─── ONE-CLICK REFILL (AgentStack pre-auth relay) ─────────────────────────────

export async function oneClickRefill(ethers, signer, sessionId, amountUsdc, onStatus = () => {}) {
  const usdcContract = new ethers.Contract(CONTRACT_ADDRESSES.usdc, ERC20_ABI, signer);
  const decimals     = await usdcContract.decimals();
  const amountWei    = ethers.parseUnits(amountUsdc.toString(), decimals);
  const userAddress  = await signer.getAddress();

  onStatus("Preparing AgentStack pre-authorised relay…");

  const allowance = await usdcContract.allowance(userAddress, CONTRACT_ADDRESSES.nanopayCoordinator);
  if (allowance < amountWei) {
    onStatus("Re-authorising USDC for relay (blanket approval)…");
    const approveTx = await usdcContract.approve(
      CONTRACT_ADDRESSES.nanopayCoordinator,
      ethers.MaxUint256
    );
    await approveTx.wait(1);
  }

  onStatus("Broadcasting refill via AgentStack relay…");
  const nanopay = new ethers.Contract(CONTRACT_ADDRESSES.nanopayCoordinator, NANOPAY_ABI, signer);
  const tx = await nanopay.topUp(sessionId, amountWei, {
    gasLimit: 120_000,
    maxPriorityFeePerGas: ethers.parseUnits("2", "gwei"),
    maxFeePerGas:         ethers.parseUnits("5", "gwei"),
  });

  onStatus("Awaiting confirmation (<3s on Arc)…");
  const receipt = await tx.wait(1);

  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// ─── SETTLEMENT / TERMINATE ───────────────────────────────────────────────────

export async function terminateAndSettle(ethers, signer, sessionId, onStatus = () => {}) {
  onStatus("Initiating escrow drain…");
  const nanopay = new ethers.Contract(CONTRACT_ADDRESSES.nanopayCoordinator, NANOPAY_ABI, signer);
  const tx      = await nanopay.drain(sessionId, { gasLimit: 80_000 });

  onStatus("Waiting for settlement confirmation…");
  const receipt = await tx.wait(1);

  const iface  = new ethers.Interface(NANOPAY_ABI);
  let refunded = 0n;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "SessionClosed") { refunded = parsed.args.refunded; break; }
    } catch {}
  }

  const usdcContract = new ethers.Contract(CONTRACT_ADDRESSES.usdc, ERC20_ABI, signer);
  const decimals     = await usdcContract.decimals();

  return {
    txHash:       receipt.hash,
    blockNumber:  receipt.blockNumber,
    refundedUsdc: parseFloat(ethers.formatUnits(refunded, decimals)).toFixed(4),
  };
}

// ─── BLOCK-SYNCED TIMER ───────────────────────────────────────────────────────

export function createBlockSyncedTimer(
  provider,
  ratePerSec        = SESSION_PARAMS.ratePerSecUsdc,
  onTick            = () => {},
  reconcileInterval = 10
) {
  let localTimer  = null;
  let lastBlockTs = null;
  let tickCount   = 0;

  const reconcile = async () => {
    try {
      const block = await provider.getBlock("latest");
      if (lastBlockTs && block?.timestamp) {
        const actualElapsed   = block.timestamp - lastBlockTs;
        const correctionDrain = (actualElapsed - reconcileInterval) * ratePerSec;
        if (Math.abs(correctionDrain) > 0.0001) onTick(correctionDrain);
      }
      lastBlockTs = block?.timestamp;
    } catch {}
  };

  return {
    start: () => {
      if (localTimer) return;
      provider.getBlock("latest").then(b => { lastBlockTs = b?.timestamp; }).catch(() => {});
      localTimer = setInterval(async () => {
        tickCount++;
        onTick(ratePerSec);
        if (tickCount % reconcileInterval === 0) await reconcile();
      }, 1000);
    },
    stop: () => {
      if (localTimer) { clearInterval(localTimer); localTimer = null; }
      tickCount = 0;
    },
  };
}

// ─── VIEM CHAIN DEFINITION ────────────────────────────────────────────────────

export const arcTestnetViem = {
  id: 31307,
  name: "Arc Testnet",
  nativeCurrency: { name: "ARC", symbol: "ARC", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.arc-testnet.io"] },
    public:  { http: ["https://rpc.arc-testnet.io"] },
  },
  blockExplorers: {
    default: { name: "Arc Explorer", url: "https://explorer.arc-testnet.io" },
  },
  testnet: true,
};

// ─── ERROR NORMALISER ─────────────────────────────────────────────────────────

export const TX_ERRORS = {
  USER_REJECTED:   "Transaction cancelled by user.",
  LOW_GAS:         "Insufficient ARC for gas. Fund wallet from Arc Testnet faucet.",
  NONCE_TOO_LOW:   "Nonce conflict — wait for pending transactions to settle.",
  CONTRACT_REVERT: "Contract call reverted. Check session state and USDC balance.",
};

export function parseWeb3Error(err) {
  const msg = err?.message || err?.reason || String(err);
  if (msg.includes("user rejected") || err?.code === 4001) return TX_ERRORS.USER_REJECTED;
  if (msg.includes("insufficient funds"))                   return TX_ERRORS.LOW_GAS;
  if (msg.includes("nonce too low"))                        return TX_ERRORS.NONCE_TOO_LOW;
  if (msg.includes("reverted"))                             return TX_ERRORS.CONTRACT_REVERT;
  return `Lỗi giao dịch: ${msg.slice(0, 120)}`;
}
