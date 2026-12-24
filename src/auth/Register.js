import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../apiService";

const initialForm = { fullname: "", username: "", password: "", confirmPassword: "", role: "editor" };

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const navigate = useNavigate();

  const update = (event) => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    if (form.password.length < 10) {
      setFeedback({ type: "error", text: "Use a password with at least 10 characters." });
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFeedback({ type: "error", text: "The passwords do not match." });
      return;
    }
    setLoading(true);
    try {
      await registerUser({
        fullname: form.fullname.trim(),
        username: form.username.trim(),
        password: form.password,
        role: form.role
      });
      setFeedback({ type: "success", text: "The account has been created successfully. The new user can now sign in." });
      setForm(initialForm);
    } catch (error) {
      setFeedback({ type: "error", text: error?.message || "We could not create this account. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0b1712] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl overflow-hidden rounded-[28px] border border-white/10 bg-[#f5f3ed] shadow-2xl lg:grid-cols-[.88fr_1.12fr]">
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#102b20] px-8 py-9 sm:px-12 sm:py-12">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_20%,rgba(190,160,99,.2),transparent_38%),linear-gradient(145deg,#173d2d_0%,#0b1b14_78%)]" />
          <div className="absolute -right-20 top-28 h-72 w-72 rounded-full border border-[#c3a66b]/20" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c8ad76]/50 bg-[#c8ad76]/10 text-xl font-semibold text-[#e5d2a5]">K</div>
            <div><p className="text-[11px] font-semibold uppercase tracking-[.38em] text-[#d2b779]">KAYZPLACE</p><p className="mt-1 text-xs uppercase tracking-[.2em] text-white/65">Staff Management</p></div>
          </div>
          <div className="relative my-14 max-w-md">
            <p className="mb-5 text-[10px] font-semibold uppercase tracking-[.3em] text-[#d2b779]">People. Performance. Progress.</p>
            <h1 className="text-4xl font-semibold leading-tight tracking-[-.04em] sm:text-5xl">Build a team that moves your business <span className="font-serif italic font-normal text-[#d7bd83]">forward.</span></h1>
            <p className="mt-6 text-sm leading-7 text-white/70">Create secure access for the people entrusted with your operations. Every account is provisioned by an authorised administrator.</p>
          </div>
          <div className="relative border-t border-white/10 pt-5 text-[10px] uppercase tracking-[.18em] text-white/45">KAYZPLACE · Clarity · Accountability · Excellence</div>
        </section>

        <section className="flex items-center justify-center px-6 py-10 text-[#183327] sm:px-12 lg:px-16">
          <div className="w-full max-w-lg">
            <div className="mb-8 flex items-center justify-between gap-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[.28em] text-[#9a8050]">Administrator workspace</p><h2 className="mt-2 text-3xl font-semibold tracking-[-.04em] text-[#173d2d]">Create an account</h2><p className="mt-2 text-sm text-[#718078]">Set up secure access for an authorised team member.</p></div>
              <span className="hidden rounded-full border border-[#d9e2d8] bg-white px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-[#53705d] sm:inline-flex">Admin only</span>
            </div>

            {feedback.text && <div role="status" className={`mb-5 rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-[#c7dfca] bg-[#eff8ef] text-[#28613a]" : "border-[#e5c7c2] bg-[#fff5f3] text-[#9a4338]"}`}>{feedback.text}</div>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div><label htmlFor="fullname" className="mb-2 block text-xs font-semibold text-[#42594b]">Full name</label><input id="fullname" name="fullname" value={form.fullname} onChange={update} required autoComplete="name" className="w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15" placeholder="Enter full name" /></div>
              <div><label htmlFor="username" className="mb-2 block text-xs font-semibold text-[#42594b]">Username</label><input id="username" name="username" value={form.username} onChange={update} required autoComplete="username" minLength={3} className="w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15" placeholder="Choose a unique username" /></div>
              <div><label htmlFor="role" className="mb-2 block text-xs font-semibold text-[#42594b]">Access role</label><select id="role" name="role" value={form.role} onChange={update} className="w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15"><option value="editor">Staff / Editor</option><option value="Admin">Administrator</option></select><p className="mt-1.5 text-[11px] text-[#849087]">Only grant administrator access when it is genuinely required.</p></div>
              <div><label htmlFor="password" className="mb-2 block text-xs font-semibold text-[#42594b]">Temporary password</label><div className="relative"><input id="password" name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={update} required minLength={10} autoComplete="new-password" className="w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3.5 pr-20 text-sm outline-none transition focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15" placeholder="At least 10 characters" /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 text-[10px] font-bold uppercase tracking-wider text-[#7c8b80]">{showPassword ? "Hide" : "Show"}</button></div></div>
              <div><label htmlFor="confirmPassword" className="mb-2 block text-xs font-semibold text-[#42594b]">Confirm password</label><input id="confirmPassword" name="confirmPassword" type={showPassword ? "text" : "password"} value={form.confirmPassword} onChange={update} required autoComplete="new-password" className="w-full rounded-xl border border-[#d9dfd5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#9a8050] focus:ring-4 focus:ring-[#b69a63]/15" placeholder="Re-enter password" /></div>
              <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#173d2d] px-5 py-4 text-sm font-semibold tracking-wide text-white shadow-[0_12px_24px_rgba(23,61,45,.18)] transition hover:bg-[#0f2d20] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Creating account..." : "Create staff account"}{!loading && <span className="text-[#d7bd83]">→</span>}</button>
            </form>
            <div className="mt-7 flex items-center justify-between border-t border-[#e1e3dc] pt-5"><Link to="/home" className="text-xs font-semibold text-[#42634e] hover:text-[#173d2d]">← Back to dashboard</Link><span className="text-[9px] uppercase tracking-[.16em] text-[#9ba49b]">Secure · Admin controlled</span></div>
          </div>
        </section>
      </div>
    </main>
  );
}
