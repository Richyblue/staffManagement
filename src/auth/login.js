import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../apiService";
import "aos/dist/aos.css";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (event) => {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      const data = await loginUser({ username, password });
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.role || "");
      const intendedPath = localStorage.getItem("intendedPath") || "/home";
      localStorage.removeItem("intendedPath");
      navigate(intendedPath);
    } catch (error) {
      setMessage(error.response?.data?.message || "We could not verify those details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full overflow-hidden bg-[#0b1712] text-white">
      <div className="grid min-h-screen lg:grid-cols-[1.08fr_.92fr]">
        <section className="relative isolate flex min-h-[440px] flex-col justify-between overflow-hidden bg-[#102b20] px-7 py-8 sm:px-12 sm:py-10 lg:min-h-screen lg:px-16 lg:py-14">
          <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_18%_20%,rgba(190,160,99,.19),transparent_36%),linear-gradient(145deg,#173d2d_0%,#0b1b14_72%)]" />
          <div className="absolute -right-24 top-24 -z-10 h-80 w-80 rounded-full border border-[#c3a66b]/20" />
          <div className="absolute -right-12 top-36 -z-10 h-56 w-56 rounded-full border border-[#c3a66b]/15" />
          <header className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c8ad76]/50 bg-[#c8ad76]/10 text-xl font-semibold tracking-tight text-[#e5d2a5]">K</div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.38em] text-[#d2b779]">KAYZPLACE</p>
              <p className="mt-1 text-xs uppercase tracking-[.2em] text-white/65">Staff Management</p>
            </div>
          </header>

          <div className="relative z-10 max-w-2xl py-12 lg:py-16">
            <p className="mb-5 inline-flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[.32em] text-[#d2b779]">
              <span className="h-px w-9 bg-[#c8ad76]" /> People. Performance. Progress.
            </p>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-5xl lg:text-6xl">
              A better way to lead your <span className="font-serif italic font-normal text-[#d7bd83]">people.</span>
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-7 text-white/70 sm:text-base">
              One considered workspace for your workforce, operations and business performance. Clear insight. Confident decisions. Exceptional standards.
            </p>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3 border-t border-white/15 pt-6">
              <div><p className="text-lg font-semibold text-[#e5d2a5]">01</p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-white/55">People</p></div>
              <div><p className="text-lg font-semibold text-[#e5d2a5]">02</p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-white/55">Operations</p></div>
              <div><p className="text-lg font-semibold text-[#e5d2a5]">03</p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-white/55">Performance</p></div>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[10px] uppercase tracking-[.18em] text-white/45">
            <span>KAYZPLACE · Management Workspace</span>
            <span>Built on clarity & accountability</span>
          </footer>
        </section>

        <section className="relative flex min-h-[620px] items-center justify-center bg-[#f5f3ed] px-6 py-12 text-[#183327] sm:px-10 lg:min-h-screen lg:px-14">
          <div className="absolute right-0 top-0 h-64 w-64 rounded-bl-full bg-[#e8e1d1]/50" />
          <div className="relative w-full max-w-md">
            <div className="mb-10 lg:hidden">
              <p className="text-xs font-semibold uppercase tracking-[.35em] text-[#987d4d]">KAYZPLACE</p>
              <p className="mt-1 text-[10px] uppercase tracking-[.22em] text-[#63776b]">Staff Management</p>
            </div>
            <div className="mb-9">
              <p className="text-[10px] font-bold uppercase tracking-[.3em] text-[#9a8050]">Secure access</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] text-[#173d2d] sm:text-4xl">Welcome back.</h2>
              <p className="mt-3 text-sm leading-6 text-[#718078]">Sign in to continue to your management workspace.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="username" className="mb-2 block text-xs font-semibold tracking-wide text-[#42594b]">Username</label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                  className="h-13 w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3 text-sm text-[#183327] outline-none transition placeholder:text-[#a5afa7] focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15"
                  placeholder="Enter your username"
                />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="block text-xs font-semibold tracking-wide text-[#42594b]">Password</label>
                  <span className="text-[10px] uppercase tracking-[.14em] text-[#9a8050]">Private & secure</span>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="h-13 w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3 pr-20 text-sm text-[#183327] outline-none transition placeholder:text-[#a5afa7] focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15"
                    placeholder="Enter your password"
                  />
                  <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 my-auto h-9 px-2 text-[10px] font-bold uppercase tracking-wider text-[#7c8b80] hover:text-[#173d2d]">
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {message && <div role="alert" className="rounded-xl border border-[#e5c7c2] bg-[#fff5f3] px-4 py-3 text-sm text-[#9a4338]">{message}</div>}

              <button type="submit" disabled={loading} className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#173d2d] px-5 py-4 text-sm font-semibold tracking-wide text-white shadow-[0_12px_24px_rgba(23,61,45,.18)] transition hover:bg-[#0f2d20] disabled:cursor-not-allowed disabled:opacity-65">
                {loading ? "Signing in..." : "Sign in to your workspace"}
                {!loading && <span className="text-[#d7bd83] transition-transform group-hover:translate-x-1">→</span>}
              </button>
            </form>

            <div className="mt-8 flex items-center gap-4">
              <span className="h-px flex-1 bg-[#e1e3dc]" />
              <span className="text-[9px] font-semibold uppercase tracking-[.2em] text-[#9ba49b]">Authorised personnel only</span>
              <span className="h-px flex-1 bg-[#e1e3dc]" />
            </div>
            <p className="mt-8 text-center text-[11px] leading-5 text-[#8a958c]">By continuing, you are accessing a protected KAYZPLACE business system. All activity is subject to company policies and access controls.</p>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Login;
