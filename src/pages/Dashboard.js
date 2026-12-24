import React from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "../components/Adminsidebar";
import Home from "./Home";
import Accounting from "./Accounting";

export default function Dashboard() {
  return (
    <div className="flex min-h-screen bg-[#f5f7f4] text-slate-800">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1680px] space-y-8 p-4 md:p-7 xl:p-9">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dce5dc] pb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.26em] text-[#a88b56]">Management intelligence</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#173f31] md:text-4xl">Executive Dashboard</h1>
              <p className="mt-2 text-sm text-slate-500">A unified view of people, branch performance and financial operations.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2"><Link to="/integrations" className="inline-flex items-center gap-2 rounded-xl bg-[#1d4935] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#153b2a]"> <span aria-hidden="true">↻</span> Sync Google Sheets</Link><div className="rounded-full border border-[#d9e3da] bg-white px-4 py-2 text-xs font-semibold text-[#345b47]">KAYZPLACE · STAFF MANAGEMENT</div></div>
          </header>
          <section aria-label="People and workforce overview" className="space-y-3">
            <div className="flex items-center gap-3"><span className="h-7 w-1 rounded-full bg-[#b69a63]"/><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a88b56]">Workforce overview</p><h2 className="text-xl font-semibold text-[#173f31]">People & operations</h2></div></div>
            <Home embedded />
          </section>
          <div className="h-px bg-gradient-to-r from-transparent via-[#cbd8cd] to-transparent"/>
          <section aria-label="Accounting and branch financial performance" className="space-y-3">
            <div className="flex items-center gap-3"><span className="h-7 w-1 rounded-full bg-[#b69a63]"/><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a88b56]">Finance intelligence</p><h2 className="text-xl font-semibold text-[#173f31]">Accounting & branch performance</h2></div></div>
            <Accounting embedded />
          </section>
        </div>
      </main>
    </div>
  );
}
