import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdminSidebar from "../components/Adminsidebar";
import { Link } from "react-router-dom";

const API_ROOT = (process.env.REACT_APP_BASE_URL || "").replace(/\/$/, "") + "/api/v1/accounting";
const dateTime = value => value ? new Date(value).toLocaleString() : "—";

export default function AccountingAuditTrail() {
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [entityId, setEntityId] = useState("");
  const [actorId, setActorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const limit = 50;

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (entityType) params.set("entity_type", entityType);
      if (action) params.set("action", action);
      if (entityId) params.set("entity_id", entityId);
      if (actorId) params.set("actor_user_id", actorId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const response = await axios.get(API_ROOT + "/audit-logs?" + params.toString(), { headers });
      setRows(response.data.data || []); setTotal(Number(response.data.total || 0));
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load audit history. Confirm the backend audit endpoint is deployed and the accounting migration is applied.");
    } finally { setLoading(false); }
  }, [headers, offset, entityType, action, entityId, actorId, from, to]);

  useEffect(() => { load(); }, [load]);
  const applyFilters = event => { event.preventDefault(); setOffset(0); load(); };
  const clearFilters = () => { setEntityType(""); setAction(""); setEntityId(""); setActorId(""); setFrom(""); setTo(""); setOffset(0); };
  const toggle = id => setExpanded(current => ({ ...current, [id]: !current[id] }));
  const pretty = value => value ? JSON.stringify(value, null, 2) : "No snapshot recorded";

  return <div className="flex min-h-screen bg-[#f4f6f3] text-slate-800">
    <AdminSidebar />
    <main className="min-w-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-[1500px] space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dce4dc] pb-6">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b8050]">Governance & accountability</p><h1 className="mt-2 text-3xl font-semibold text-[#183b2d]">Accounting Audit Trail</h1><p className="mt-2 text-sm text-slate-500">Read-only history of accounting actions, actors, timestamps and recorded changes.</p></div>
        <div className="flex gap-2"><Link to="/accounting" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Accounting dashboard</Link><button onClick={load} disabled={loading} className="rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">Refresh</button></div>
      </header>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold text-[#183b2d]">Filter audit records</h2><p className="text-xs text-slate-500">Search by action, accounting record, actor or date.</p></div><span className="text-sm font-semibold text-[#183b2d]">{total.toLocaleString()} records</span></div>
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs font-semibold text-slate-500">Entity type<input value={entityType} onChange={e => setEntityType(e.target.value)} placeholder="accounting_entry" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-500">Action<input value={action} onChange={e => setAction(e.target.value)} placeholder="created, posted, voided..." className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-500">Record ID<input type="number" min="1" value={entityId} onChange={e => setEntityId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-500">Actor user ID<input type="number" min="1" value={actorId} onChange={e => setActorId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-500">From date<input type="date" value={from} onChange={e => setFrom(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-500">To date<input type="date" min={from || undefined} value={to} onChange={e => setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-3"><button type="submit" className="rounded-lg bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">Apply filters</button><button type="button" onClick={clearFilters} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Clear filters</button></div>
        </form>
      </section>
      <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Timestamp</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Record ID</th><th className="p-3">Actor user ID</th><th className="p-3">Note</th><th className="p-3">Details</th></tr></thead><tbody>
          {rows.map(row => <React.Fragment key={row.id}><tr className="border-t border-slate-100"><td className="whitespace-nowrap p-3">{dateTime(row.createdAt)}</td><td className="p-3"><span className="rounded-full bg-[#edf4ee] px-2.5 py-1 text-xs font-semibold text-[#24523a]">{row.action}</span></td><td className="p-3">{row.entity_type}</td><td className="p-3 font-semibold">#{row.entity_id}</td><td className="p-3">{row.actor_user_id ?? "System / unavailable"}</td><td className="max-w-[260px] p-3">{row.note || "—"}</td><td className="p-3"><button onClick={() => toggle(row.id)} className="font-semibold text-[#1d4935]">{expanded[row.id] ? "Hide" : "View"} changes</button></td></tr>
          {expanded[row.id] && <tr className="border-t border-slate-100 bg-[#f8faf7]"><td colSpan="7" className="p-4"><div className="grid gap-4 lg:grid-cols-2"><div><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Before</h3><pre className="max-h-80 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{pretty(row.before_data)}</pre></div><div><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">After</h3><pre className="max-h-80 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{pretty(row.after_data)}</pre></div></div></td></tr>}</React.Fragment>)}
        </tbody></table>{!loading && !rows.length && <p className="p-6 text-center text-sm text-slate-500">No audit records match these filters.</p>}{loading && <p className="p-6 text-center text-sm text-slate-500">Loading audit history…</p>}</div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm"><span className="text-slate-500">Showing {total ? offset + 1 : 0}–{Math.min(offset + rows.length, total)} of {total}</span><div className="flex gap-2"><button disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - limit))} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={offset + limit >= total || loading} onClick={() => setOffset(offset + limit)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>
      </section>
      <p className="text-xs leading-5 text-slate-400">Audit records are displayed read-only. Historical actions from before audit logging was introduced are not reconstructed. Actor IDs are shown because this endpoint does not yet resolve them to staff or user names.</p>
    </div></main>
  </div>;
}
