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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-[#09130f] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center">
              PG
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">ParkGuard API Sign In</h2>
              <p className="text-xs text-emerald-200/60">
                JWT Auth for live PostgreSQL + Redis backend
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-emerald-800 px-2.5 py-1 font-mono text-xs text-emerald-200 hover:bg-emerald-950"
          >
            Close
          </button>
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
              placeholder="••••••••"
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
              ? "Sign In"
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
          <span className="font-mono text-[11px]">Demo: watchman@parkguard.local</span>
        </div>
      </div>
    </div>
  );
}
