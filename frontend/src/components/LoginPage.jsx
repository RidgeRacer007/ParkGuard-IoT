import React, { useState } from "react";
import { api, saveAuth } from "../api/client";

export default function LoginPage({ onLoginSuccess, onClose }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("watchman");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, password, role);
      saveAuth(data.token, data.user);
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillCredentials(demoEmail, demoPass) {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPass);
    setError("");
  }

  const wrapperClass = onClose
    ? "fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    : "min-h-screen flex items-center justify-center bg-[#050a08] px-4 py-8 text-emerald-50";

  return (
    <div
      className={wrapperClass}
      onClick={onClose ? onClose : undefined}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-[#09130f] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center">
              PG
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-400">
                ParkGuard Control Room
              </p>
              <h1 className="text-lg font-bold text-white">JWT Auth Sign In</h1>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-emerald-800 px-2.5 py-1 font-mono text-xs text-emerald-200 hover:bg-emerald-950"
            >
              Close
            </button>
          )}
        </div>

        {/* Visible JWT Demo Credentials Box */}
        <div className="mb-5 rounded-xl border border-emerald-800/70 bg-[#050a08] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold text-emerald-300">
              JWT Auth Credentials
            </span>
            <span className="font-mono text-[10px] text-emerald-200/60">
              Click to autofill
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillCredentials("watchman@parkguard.local", "watchman123")}
              className="flex-1 text-left rounded-lg border border-emerald-900 bg-[#09130f] hover:border-emerald-400 px-2.5 py-1.5 font-mono text-[11px] text-emerald-100 transition-colors"
            >
              <div className="font-bold text-emerald-300">Watchman</div>
              <div className="text-[10px] text-emerald-200/80">watchman@parkguard.local</div>
              <div className="text-[10px] text-amber-300/90">Pass: watchman123</div>
            </button>
            <button
              type="button"
              onClick={() => fillCredentials("manager@parkguard.local", "manager123")}
              className="flex-1 text-left rounded-lg border border-emerald-900 bg-[#09130f] hover:border-emerald-400 px-2.5 py-1.5 font-mono text-[11px] text-emerald-100 transition-colors"
            >
              <div className="font-bold text-emerald-300">Manager</div>
              <div className="text-[10px] text-emerald-200/80">manager@parkguard.local</div>
              <div className="text-[10px] text-amber-300/90">Pass: manager123</div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-xs text-emerald-200/80 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="watchman@parkguard.local"
              className="w-full rounded-lg border border-emerald-900 bg-[#050a08] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-emerald-200/80 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="watchman123"
              className="w-full rounded-lg border border-emerald-900 bg-[#050a08] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="block font-mono text-xs text-emerald-200/80 mb-1">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-emerald-900 bg-[#050a08] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="watchman">Watchman</option>
                <option value="manager">Manager</option>
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-slate-950 transition-colors"
          >
            {loading
              ? "Authenticating..."
              : mode === "login"
              ? "Sign In with JWT"
              : "Create Account"}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-emerald-200/60">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
            className="text-emerald-400 hover:underline"
          >
            {mode === "login"
              ? "Need an account? Register"
              : "Already registered? Sign In"}
          </button>
          <span className="font-mono text-[10px]">PostgreSQL + Redis Protected</span>
        </div>
      </div>
    </div>
  );
}
