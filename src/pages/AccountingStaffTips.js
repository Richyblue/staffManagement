import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdminSidebar from "../components/Adminsidebar";
import { Link } from "react-router-dom";

const API_ROOT = (process.env.REACT_APP_BASE_URL || "").replace(/\/$/, "") + "/api/v1/accounting";
const money = value => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(Number(value || 0));
const today = () => new Date().toISOString().slice(0, 10);
const dateLabel = value => value ? new Date(value + "T00:00:00").toLocaleDateString() : "—";

function AccountingStaffTips() {
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const request = useCallback((method, path, data) => axios({ method, url: API_ROOT + path, data, headers }), [headers]);
  const [branches, setBranches] = useState([]);
  const [staff, setStaff] = useState([]);
  const [balances, setBalances] = useState([]);
  const [pool, setPool] = useState([]);
  const [workbookTips, setWorkbookTips] = useState([]);
  const [workbookTipNotice, setWorkbookTipNotice] = useState("");
  const [allocations, setAllocations] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [weekFilter, setWeekFilter] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffId, setStaffId] = useState("");
  const [entryDate, setEntryDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [b, s, p, bal, a, po] = await Promise.all([
        request("get", "/branches"),
        request("get", "/staff?limit=250" + (staffSearch.trim() ? "&search=" + encodeURIComponent(staffSearch.trim()) : "")),
        request("get", "/staff-tips/unallocated" + (branchId ? "?branch_id=" + branchId : "")),
        request("get", "/staff-tips/balances" + (branchId ? "?branch_id=" + branchId : "")),
        request("get", "/entries?entry_type=staff_tip&status=draft&limit=250" + (branchId ? "&branch_id=" + branchId : "")),
        request("get", "/entries?entry_type=staff_tip_payout&status=draft&limit=250" + (branchId ? "&branch_id=" + branchId : ""))
      ]);
      setBranches(b.data.data || []); setStaff(s.data.data || []);
      setPool(p.data.data || []); setBalances(bal.data.data || []);
      setAllocations(a.data.data || []); setPayouts(po.data.data || []);

    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load staff tip records. Confirm the accounting database migration and API deployment.");
    } finally { setLoading(false); }
  }, [request, branchId, staffSearch]);

  useEffect(() => {
    let active = true;
    request("get", "/workbook/auto-analysis")
      .then(response => {
        if (!active) return;
        const rows = response.data?.reconciliation?.weekly || [];
        const detected = rows.filter(row => row.tips !== null && row.tips !== undefined)
          .map(row => ({ source_sheet: row.source_sheet, period_label: row.period_label, branch: row.branch, amount: Number(row.tips || 0) }));
        setWorkbookTips(detected);
        setWorkbookTipNotice(response.data?.notice || "");
      })
      .catch(() => {
        if (active) setWorkbookTipNotice("Imported workbook tip totals could not be loaded. The posted ledger remains the source for payable balances.");
      });
    return () => { active = false; };
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const selectedBalance = balances.find(item => String(item.staff_id) === String(staffId) && String(item.branch?.id) === String(branchId));
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const path = event.nativeEvent.submitter?.name === "payout" ? "/staff-tips/payout-requests" : "/staff-tips/allocations";
    try {
      const response = await request("post", path, { staff_id: Number(staffId), branch_id: Number(branchId), entry_date: entryDate, amount: Number(amount), description: reason });
      setNotice(response.data.message || "Request saved as a draft for approval.");
      setAmount(""); setReason(""); await load();
    } catch (err) { setError(err?.response?.data?.message || "Unable to save the tip record."); }
    finally { setBusy(false); }
  };
  const postEntry = async (id, label) => {
    if (!window.confirm("Approve and post this " + label + "? This will update the staff tip balance.")) return;
    setBusy(true); setError(""); setNotice("");
    try { const response = await request("post", "/entries/" + id + "/post", {}); setNotice(response.data.message || "Entry posted."); await load(); }
    catch (err) { setError(err?.response?.data?.message || "Unable to post this entry."); }
    finally { setBusy(false); }
  };
  const visiblePool = pool.filter(item => !branchId || String(item.branch?.id) === String(branchId));
  const visibleBalances = balances.filter(item => !branchId || String(item.branch?.id) === String(branchId));
  const branchName = id => branches.find(item => String(item.id) === String(id))?.name || "";
  const normalizeBranch = value => {
    const key = String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (key.includes("lekki")) return "lekki";
    if (key.includes("surulere")) return "surulere";
    if (key.includes("vgc") || key.includes("victoria")) return "vgc";
    return key;
  };
  const normalizeWeek = value => {
    const match = String(value || "").match(/week\s*(\d+)/i);
    if (!match) return String(value || "Unlabelled period");
    const number = Number(match[1]);
    const words = ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen","Twenty"];
    return "Week " + (words[number] || number);
  };
  const availableWeeks = [...new Set(workbookTips.map(row => normalizeWeek(row.period_label)))];
  const visibleWorkbookTips = workbookTips.filter(row =>
    (!branchId || normalizeBranch(branchName(branchId)) === normalizeBranch(row.branch)) &&
    (!weekFilter || normalizeWeek(row.period_label) === weekFilter)
  );
  const staffTipSummary = useMemo(() => {
    const grouped = new Map();
    visibleBalances.forEach(item => {
      const key = String(item.staff_id);
      if (!grouped.has(key)) grouped.set(key, { staff_id: item.staff_id, name: item.name || "Unknown staff", employee_code: item.employee_code || null, tips_posted: 0, tips_paid: 0, tip_payable: 0 });
      const row = grouped.get(key);
      row.tips_posted += Number(item.tips_posted || 0);
      row.tips_paid += Number(item.tips_paid || 0);
      row.tip_payable += Number(item.tip_payable || 0);
    });
    return [...grouped.values()].map(item => ({ ...item, tips_posted: Number(item.tips_posted.toFixed(2)), tips_paid: Number(item.tips_paid.toFixed(2)), tip_payable: Number(item.tip_payable.toFixed(2)) })).sort((x, y) => x.name.localeCompare(y.name));
  }, [visibleBalances]);
  const payableTotal = visibleBalances.reduce((sum, row) => sum + Number(row.tip_payable || 0), 0);
  const allocatedTotal = visibleBalances.reduce((sum, row) => sum + Number(row.tips_posted || 0), 0);
  const paidTotal = visibleBalances.reduce((sum, row) => sum + Number(row.tips_paid || 0), 0);
  const detectedTotal = visibleWorkbookTips.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return <div className="flex min-h-screen bg-[#f4f6f3] text-slate-800">
    <AdminSidebar />
    <main className="min-w-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-[1500px] space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dce4dc] pb-6">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b8050]">Finance & controls</p><h1 className="mt-2 text-3xl font-semibold text-[#183b2d]">Staff Tips & Payouts</h1><p className="mt-2 text-sm text-slate-500">Allocate recorded branch tips to staff, review payable balances and approve payout requests.</p></div>
        <div className="flex gap-2"><Link to="/accounting" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Accounting dashboard</Link><button onClick={load} disabled={loading} className="rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">Refresh</button></div>
      </header>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a88b56]">Performance view</p><h2 className="mt-1 font-semibold text-[#183b2d]">Filter tip performance</h2><p className="mt-1 text-xs text-slate-500">Choose a reporting week and branch. Workbook figures remain separate from posted staff balances.</p></div>
          <div className="flex flex-wrap gap-3">
            <label className="text-xs font-semibold text-slate-500">Reporting week<select value={weekFilter} onChange={e => setWeekFilter(e.target.value)} className="mt-1 block min-w-[155px] rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">All weeks</option>{availableWeeks.map(week => <option key={week} value={week}>{week}</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-500">Branch<select value={branchId} onChange={e => setBranchId(e.target.value)} className="mt-1 block min-w-[155px] rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">All branches</option>{branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          </div>
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[{label:"Workbook tips detected",value:money(detectedTotal),note:"Source totals · selected filters",accent:"text-[#183b2d]"},{label:"Tips allocated to staff",value:money(allocatedTotal),note:"Posted ledger allocations",accent:"text-[#183b2d]"},{label:"Tips paid",value:money(paidTotal),note:"Posted payout entries",accent:"text-[#183b2d]"},{label:"Staff tips payable",value:money(payableTotal),note:"Outstanding posted entitlement",accent:"text-[#9b7440]"}].map(card => <div key={card.label} className="rounded-2xl border border-[#dce5dc] bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">{card.label}</p><p className={"mt-2 text-xl font-bold tracking-tight " + card.accent}>{card.value}</p><p className="mt-1 text-[11px] text-slate-400">{card.note}</p></div>)}
      </section>
      <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#183b2d]">Branch tip pool</h2><p className="text-xs text-slate-500">Only posted, unallocated branch-level staff tip entries are available for allocation.</p></div><span className="text-xs text-slate-500">Branch summary follows the filters above.</span></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visiblePool.map(item => <div key={item.branch?.id} className="rounded-xl bg-[#f3f7f2] p-4"><p className="text-sm text-slate-500">{item.branch?.name || "Branch"}</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{money(item.amount)}</p><p className="mt-1 text-xs text-slate-400">{item.entry_count} posted source record(s)</p></div>)}{!visiblePool.length && <p className="text-sm text-slate-500">No unallocated posted tips for this branch/filter.</p>}</div>
        <p className="mt-3 text-xs text-slate-500">Unallocated tips remain staff entitlements, not company revenue. Draft allocations reserve pool capacity but are not payable until posted.</p>
      </section>
      <section className="rounded-2xl border border-[#e2e9e2] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a88b56]">Imported workbook · automatic detection</p><h2 className="mt-1 font-semibold text-[#183b2d]">Tips detected in spreadsheet</h2><p className="mt-1 text-xs text-slate-500">Read-only source figures from saved Google Sheets imports. These are not yet posted ledger entries or staff payables.</p></div>
          <span className="rounded-full border border-[#e7dfcc] bg-[#fbf8f0] px-3 py-1.5 text-[10px] font-semibold text-[#806b42]">SOURCE DATA · NOT POSTED</span>
        </div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[#f3f6f2] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="p-3">Worksheet</th><th className="p-3">Week</th><th className="p-3">Branch</th><th className="p-3 text-right">Tips detected</th></tr></thead><tbody>{visibleWorkbookTips.map((row,index)=><tr key={row.source_sheet+row.period_label+row.branch+index} className="border-t border-slate-100"><td className="p-3 text-xs text-slate-500">{row.source_sheet || "Imported workbook"}</td><td className="p-3">{row.period_label}</td><td className="p-3">{row.branch}</td><td className="p-3 text-right font-semibold tabular-nums">{money(row.amount)}</td></tr>)}</tbody></table>{!workbookTips.length && <p className="p-4 text-sm text-slate-500">No separately recorded tip totals were detected in the imported workbook.</p>}</div>
        <p className="mt-3 text-xs leading-5 text-slate-500">{workbookTipNotice} To allocate these totals, they must first be reviewed and posted into the accounting ledger as branch-level tip entries. The system will not guess individual staff shares.</p>
      </section>
      <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a88b56]">Staff entitlement report</p><h2 className="mt-1 font-semibold text-[#183b2d]">Tips by staff member</h2><p className="mt-1 text-xs text-slate-500">Totals are grouped across branches, or limited to the branch selected above. Only posted allocations and payouts are included.</p></div><span className="text-xs text-slate-500">{staffTipSummary.length} staff member(s)</span></div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#f3f6f2] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="p-3">Staff member</th><th className="p-3 text-right">Tips earned</th><th className="p-3 text-right">Tips paid</th><th className="p-3 text-right">Outstanding</th></tr></thead><tbody>{staffTipSummary.map(item => <tr key={item.staff_id} className="border-t border-slate-100"><td className="p-3 font-medium text-[#183b2d]">{item.name}<span className="block text-xs text-slate-400">{item.employee_code || "—"}</span></td><td className="p-3 text-right tabular-nums">{money(item.tips_posted)}</td><td className="p-3 text-right tabular-nums">{money(item.tips_paid)}</td><td className="p-3 text-right font-semibold tabular-nums text-[#183b2d]">{money(item.tip_payable)}</td></tr>)}{!staffTipSummary.length && <tr><td colSpan="4" className="p-4 text-sm text-slate-500">No posted individual staff tip allocations for this branch yet. Branch-level workbook totals above are not assigned to staff until an authorised admin posts an allocation linked to a named staff member.</td></tr>}</tbody>{staffTipSummary.length > 0 && <tfoot className="border-t-2 border-[#dce5dc] bg-[#f8faf7] font-semibold"><tr><td className="p-3">Total</td><td className="p-3 text-right">{money(allocatedTotal)}</td><td className="p-3 text-right">{money(paidTotal)}</td><td className="p-3 text-right">{money(payableTotal)}</td></tr></tfoot>}</table></div>
      </section>
      <section className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div><h2 className="font-semibold text-[#183b2d]">Create staff tip record</h2><p className="text-xs text-slate-500">Allocations and payout requests start as drafts and require an admin posting action.</p></div>
          <label className="block text-xs font-semibold text-slate-500">Find staff<input value={staffSearch} onChange={e => setStaffSearch(e.target.value)} placeholder="Search name or employee code" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <label className="block text-xs font-semibold text-slate-500">Staff member<select required value={staffId} onChange={e => setStaffId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm"><option value="">Select staff</option>{staff.map(person => <option key={person.id} value={person.id}>{person.name}{person.employee_code ? " · " + person.employee_code : ""}</option>)}</select></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-500">Entry date<input required type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-500">Amount (₦)<input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label></div>
          <label className="block text-xs font-semibold text-slate-500">Reason / reference<input required minLength="3" value={reason} onChange={e => setReason(e.target.value)} placeholder="Customer tip allocation or payout reference" className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
          <div className="rounded-lg bg-[#f5f8f4] p-3 text-xs text-slate-500">Selected staff payable balance for this branch: <strong className="text-[#183b2d]">{money(selectedBalance?.tip_payable || 0)}</strong></div>
          <div className="flex flex-wrap gap-2"><button name="allocation" type="submit" disabled={busy || !branchId || !staffId} className="rounded-lg bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : "Create tip allocation"}</button><button name="payout" type="submit" disabled={busy || !branchId || !staffId} className="rounded-lg border border-[#1d4935] px-4 py-2.5 text-sm font-semibold text-[#1d4935] disabled:opacity-50">Request payout</button></div>
        </form>
        <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><h2 className="font-semibold text-[#183b2d]">Staff tip balances</h2><p className="mt-1 text-xs text-slate-500">Posted staff tip allocations less posted payouts. Draft records are excluded.</p>
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Staff</th><th className="p-3">Branch</th><th className="p-3 text-right">Tips allocated</th><th className="p-3 text-right">Paid</th><th className="p-3 text-right">Payable</th></tr></thead><tbody>{visibleBalances.map(item => <tr key={item.staff_id + "-" + item.branch?.id} className="border-t border-slate-100"><td className="p-3 font-medium">{item.name}<span className="block text-xs text-slate-400">{item.employee_code || "—"}</span></td><td className="p-3">{item.branch?.name || "—"}</td><td className="p-3 text-right">{money(item.tips_posted)}</td><td className="p-3 text-right">{money(item.tips_paid)}</td><td className="p-3 text-right font-semibold text-[#183b2d]">{money(item.tip_payable)}</td></tr>)}</tbody></table>{!visibleBalances.length && <p className="p-4 text-sm text-slate-500">No posted staff tip balances for this branch.</p>}</div>
        </div>
      </section>
      <section className="grid gap-4 xl:grid-cols-2">{[{ title: "Pending tip allocations", rows: allocations, label: "allocation" }, { title: "Pending payout requests", rows: payouts, label: "payout" }].map(group => <div key={group.title} className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><h2 className="font-semibold text-[#183b2d]">{group.title}</h2><p className="mt-1 text-xs text-slate-500">Draft entries only. Posting is the approval action.</p><div className="mt-3 space-y-2">{group.rows.map(entry => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5f8f4] p-3"><div className="min-w-0"><p className="font-semibold text-[#183b2d]">#{entry.id} · {entry.branch?.name || "Branch"}</p><p className="text-xs text-slate-500">{dateLabel(entry.entry_date)} · Staff ID {entry.staff_id || "—"} · {entry.description || "No description"}</p><p className="mt-1 text-sm font-bold">{money(entry.amount)}</p></div><button disabled={busy} onClick={() => postEntry(entry.id, group.label)} className="rounded-lg bg-[#1d4935] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve & post</button></div>)}{!group.rows.length && <p className="text-sm text-slate-500">No pending {group.label} records.</p>}</div></div>)}</section>
      <p className="text-xs leading-5 text-slate-400">{loading ? "Loading records…" : "Balances are calculated from posted records only. A payout request is not counted as paid until an authorised admin posts it."}</p>
    </div></main>
  </div>;
}
export default AccountingStaffTips;
