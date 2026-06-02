// src/App.jsx
// ─── Root của ứng dụng ────────────────────────────────────────────────────────
// Nhiệm vụ duy nhất: bọc AgentWorkspaceProvider và render Dashboard.
// Toàn bộ logic nằm trong context/ và services/ — App.jsx chỉ là "dây nối".
// ─────────────────────────────────────────────────────────────────────────────

import { AgentWorkspaceProvider } from "./context/AgentWorkspaceContext";
import Dashboard from "./Dashboard";

export default function App() {
  return (
    // AgentWorkspaceProvider cung cấp state toàn cục (balance, agents, wallet)
    // cho toàn bộ cây component bên dưới.
    // Tất cả các component con (ControlPanel, AgentWorkspace, FinancialLedger)
    // dùng useAgentWorkspace() để đọc và cập nhật state này.
    <AgentWorkspaceProvider>
      <Dashboard />
    </AgentWorkspaceProvider>
  );
}
