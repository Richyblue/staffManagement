import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCloudArrowUp,
  faFileExcel,
  faLink,
  faRotate,
  faShieldHalved,
  faCircleCheck,
  faCircleExclamation,
  faPlus,
  faTrash,
  faUnlink
} from "@fortawesome/free-solid-svg-icons";
import AdminSidebar from "../components/Adminsidebar";
import { useSearchParams } from "react-router-dom";

const BASE_URL = process.env.REACT_APP_BASE_URL;
const API_ROOT = BASE_URL + "api/v1/google-sheets";

const TARGET_LABELS = {
  employee_code: "Employee ID",
  first_name: "First name",
  last_name: "Last name",
  email: "Email address",
  phone: "Phone number",
  country: "Country",
  state: "State",
  city: "City",
  address: "Residential address",
  gender: "Gender",
  marital_status: "Marital status",
  language: "Language",
  dob: "Date of birth"
};

const EMPTY_SPREADSHEET = {
  spreadsheetId: "",
  spreadsheetName: "",
  worksheetName: "Sheet1",
  headerRow: 1
};

function GoogleSheets() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [spreadsheetForm, setSpreadsheetForm] = useState(EMPTY_SPREADSHEET);
  const [selectedId, setSelectedId] = useState("");
  const [allowedFields, setAllowedFields] = useState(Object.keys(TARGET_LABELS));
  const [mappings, setMappings] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selectedJobLogs, setSelectedJobLogs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [logsTruncated, setLogsTruncated] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [mappingLoading, setMappingLoading] = useState(false);
  const [inspection, setInspection] = useState(null);
  const [inspectionLoading, setInspectionLoading] = useState(false);
  const [detectedWorksheet, setDetectedWorksheet] = useState("");
  const [rawImport, setRawImport] = useState(null);
  const [rawImportLoading, setRawImportLoading] = useState(false);

  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const selectedSpreadsheet = useMemo(
    () => (status?.spreadsheets || []).find((item) => String(item.id) === String(selectedId)),
    [status, selectedId]
  );

  const showError = (err, fallback) => {
    setError(err?.response?.data?.message || err?.message || fallback);
    setNotice("");
  };

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(API_ROOT + "/status", { headers });
      setStatus(response.data);
      const sheets = response.data.spreadsheets || [];
      setSelectedId((current) => current && sheets.some((sheet) => String(sheet.id) === String(current))
        ? current
        : sheets.length ? String(sheets[0].id) : "");
      setError("");
    } catch (err) {
      showError(err, "Unable to load Google Sheets settings.");
    } finally {
      setLoading(false);
    }
  }, [headers]);

  const loadSelectedData = useCallback(async (connectionId) => {
    if (!connectionId) {
      setMappings([]);
      setJobs([]);
      return;
    }
    setMappingLoading(true);
    try {
      const [mappingResponse, jobsResponse] = await Promise.all([
        axios.get(API_ROOT + "/spreadsheets/" + connectionId + "/mappings", { headers }),
        axios.get(API_ROOT + "/spreadsheets/" + connectionId + "/sync-jobs", { headers })
      ]);
      setAllowedFields(mappingResponse.data.allowedFields || Object.keys(TARGET_LABELS));
      setMappings((mappingResponse.data.mappings || []).map((item) => ({
        sourceColumn: item.sourceColumn,
        targetField: item.targetField,
        isEnabled: item.isEnabled !== false,
        isRequired: item.isRequired === true
      })));
      setJobs(jobsResponse.data.jobs || []);
      setSelectedJobId("");
      setSelectedJobLogs([]);
    } catch (err) {
      showError(err, "Unable to load spreadsheet mappings or sync history.");
    } finally {
      setMappingLoading(false);
    }
  }, [headers]);

  const loadRawImport = useCallback(async (connectionId, worksheetName) => {
    if (!connectionId) { setRawImport(null); return; }
    setRawImportLoading(true);
    try {
      const response = await axios.get(API_ROOT + "/spreadsheets/" + connectionId + "/imported-data", { headers, params: worksheetName ? { worksheetName } : {} });
      setRawImport(response.data.import || null);
    } catch (err) {
      if (err?.response?.status === 404) setRawImport(null);
      else showError(err, "Unable to load imported spreadsheet data.");
    } finally { setRawImportLoading(false); }
  }, [headers]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (selectedId) loadRawImport(selectedId, selectedSpreadsheet?.worksheetName);
    else setRawImport(null);
  }, [selectedId, selectedSpreadsheet?.worksheetName, loadRawImport]);

  useEffect(() => {
    if (selectedId) loadSelectedData(selectedId);
    else {
      setMappings([]);
      setJobs([]);
    }
  }, [selectedId, loadSelectedData]);

  useEffect(() => {
    const result = searchParams.get("google");
    if (result) {
      const messages = {
        connected: "Google account connected successfully.",
        cancelled: "Google account connection was cancelled.",
        invalid_callback: "Google did not return a valid authorization response.",
        invalid_state: "The Google authorization could not be verified. Please try again.",
        connection_failed: "Google account connection failed. Check the backend OAuth configuration.",
        refresh_token_missing: "Google did not provide a refresh token. Reconnect and approve the requested access."
      };
      if (result === "connected") setNotice(messages[result]);
      else setError(messages[result] || "Google connection status: " + result);
      setSearchParams({}, { replace: true });
      loadStatus();
    }
  }, [searchParams, setSearchParams, loadStatus]);

  const importSpreadsheetAsIs = async () => {
    if (!selectedId || !selectedSpreadsheet) return;
    setBusy("raw-import"); setError(""); setNotice("");
    try {
      const worksheetName = detectedWorksheet || selectedSpreadsheet.worksheetName;
      const response = await axios.post(API_ROOT + "/spreadsheets/" + selectedId + "/import-as-is", { worksheetName }, { headers });
      const importedWorksheets = response.data.imports || (response.data.import ? [response.data.import] : []);
      setRawImport(importedWorksheets[0] || null);
      setNotice(response.data.message || ("Successfully saved " + importedWorksheets.length + " worksheet(s)."));
      await loadStatus();
    } catch (err) { showError(err, "Unable to import this worksheet."); }
    finally { setBusy(""); }
  };
  const connectGoogle = async () => {
    setBusy("connect");
    setError("");
    try {
      const response = await axios.get(API_ROOT + "/oauth/start", { headers });
      if (!response.data.authorizationUrl) throw new Error("Google authorization URL was not returned.");
      window.location.assign(response.data.authorizationUrl);
    } catch (err) {
      showError(err, "Unable to start Google account connection.");
      setBusy("");
    }
  };

  const disconnectGoogle = async () => {
    if (!window.confirm("Disconnect this Google account? Its registered spreadsheets will be paused.")) return;
    setBusy("disconnect");
    setError("");
    try {
      const response = await axios.delete(API_ROOT + "/connection", { headers });
      setNotice(response.data.message || "Google account disconnected.");
      setSelectedId("");
      await loadStatus();
    } catch (err) {
      showError(err, "Unable to disconnect Google account.");
    } finally {
      setBusy("");
    }
  };

  const extractSpreadsheetId = (value) => {
    const text = String(value || "").trim();
    const match = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : text;
  };

  const registerSpreadsheet = async (event) => {
    event.preventDefault();
    setBusy("register");
    setError("");
    setNotice("");
    try {
      const spreadsheetId = extractSpreadsheetId(spreadsheetForm.spreadsheetId);
      const response = await axios.post(API_ROOT + "/spreadsheets", {
        ...spreadsheetForm,
        spreadsheetId,
        headerRow: Number(spreadsheetForm.headerRow)
      }, { headers });
      setNotice(response.data.message || "Spreadsheet registered.");
      setSpreadsheetForm(EMPTY_SPREADSHEET);
      await loadStatus();
      if (response.data.spreadsheet?.id) setSelectedId(String(response.data.spreadsheet.id));
    } catch (err) {
      showError(err, "Unable to register this spreadsheet.");
    } finally {
      setBusy("");
    }
  };

  const addMapping = () => {
    const employeeCodeAlreadyMapped = mappings.some((mapping) => mapping.targetField === "employee_code");
    const unused = allowedFields.find((field) => !mappings.some((mapping) => mapping.targetField === field));
    const defaultField = !employeeCodeAlreadyMapped && allowedFields.includes("employee_code")
      ? "employee_code"
      : unused;
    if (!defaultField) {
      setError("All available staff fields have already been mapped.");
      setNotice("");
      return;
    }
    setMappings((current) => current.concat([{
      sourceColumn: "",
      targetField: defaultField,
      isEnabled: true,
      isRequired: defaultField === "employee_code"
    }]));
  };

  const updateMapping = (index, key, value) => {
    setMappings((current) => current.map((mapping, i) => i === index ? { ...mapping, [key]: value } : mapping));
  };

  const saveMappings = async () => {
    if (!selectedId) return;
    setBusy("mappings");
    setError("");
    setNotice("");
    try {
      const response = await axios.put(API_ROOT + "/spreadsheets/" + selectedId + "/mappings", { mappings }, { headers });
      setNotice(response.data.message || "Column mappings saved.");
      await loadSelectedData(selectedId);
    } catch (err) {
      showError(err, "Unable to save column mappings.");
    } finally {
      setBusy("");
    }
  };

  const inspectSelectedSpreadsheet = async () => {
    if (!selectedId) return;
    setInspectionLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await axios.get(API_ROOT + "/spreadsheets/" + selectedId + "/inspect", { headers });
      const result = response.data;
      setInspection(result);
      const sheets = result.worksheets || [];
      const best = sheets.find((sheet) => sheet.employeeIdFound) || sheets.find((sheet) => sheet.detected);
      if (best) {
        setDetectedWorksheet(best.title);
        setMappings(best.mappings || []);
        setNotice("Spreadsheet detected. Review the selected worksheet and suggested field matches, then apply them.");
      } else {
        setDetectedWorksheet(sheets[0]?.title || "");
        setError("The spreadsheet was read, but no clear header row or Employee ID column was detected. You can still review the worksheet preview.");
      }
    } catch (err) {
      showError(err, "Unable to inspect this spreadsheet.");
    } finally {
      setInspectionLoading(false);
    }
  };

  const applyDetectedStructure = async () => {
    if (!selectedSpreadsheet || !inspection) return;
    const worksheet = (inspection.worksheets || []).find((sheet) => sheet.title === detectedWorksheet);
    if (!worksheet || !worksheet.detected) {
      setError("Select a worksheet with a detected header row first.");
      return;
    }
    setBusy("apply-detected");
    setError("");
    setNotice("");
    try {
      await axios.post(API_ROOT + "/spreadsheets", {
        spreadsheetId: selectedSpreadsheet.spreadsheetId,
        spreadsheetName: inspection.spreadsheetName || selectedSpreadsheet.spreadsheetName,
        worksheetName: worksheet.title,
        headerRow: worksheet.headerRow
      }, { headers });
      if (mappings.length) {
        await axios.put(API_ROOT + "/spreadsheets/" + selectedId + "/mappings", { mappings }, { headers });
        setNotice("Worksheet settings applied and " + mappings.length + " column mapping(s) saved. Employee ID is optional for setup; syncing requires a safe matching key.");
      } else {
        setNotice("Worksheet detected and settings applied. No supported staff fields were found in this sheet. Add at least one permitted column to create an import mapping. Bank account details are excluded for security.");
      }
      await loadStatus();
      await loadSelectedData(selectedId);
    } catch (err) {
      showError(err, "Unable to apply the detected spreadsheet structure.");
    } finally {
      setBusy("");
    }
  };

  const loadJobLogs = async (jobId) => {
    if (!selectedId || !jobId) return;
    setSelectedJobId(String(jobId));
    setLogsLoading(true);
    try {
      const response = await axios.get(
        API_ROOT + "/spreadsheets/" + selectedId + "/sync-jobs/" + jobId + "/logs",
        { headers }
      );
      setSelectedJobLogs(response.data.logs || []);
      setLogsTruncated(response.data.truncated === true);
    } catch (err) {
      showError(err, "Unable to load row-level sync details.");
      setSelectedJobLogs([]);
      setLogsTruncated(false);
    } finally {
      setLogsLoading(false);
    }
  };

  const requestSync = async () => {
    if (!selectedId) return;
    setBusy("sync");
    setError("");
    setNotice("");
    try {
      const response = await axios.post(API_ROOT + "/spreadsheets/" + selectedId + "/sync", {}, { headers });
      setNotice(response.data.message || "Sync request queued.");
      await loadSelectedData(selectedId);
    } catch (err) {
      showError(err, "Unable to queue a sync request.");
    } finally {
      setBusy("");
    }
  };

  const refreshAll = async () => {
    await loadStatus();
    if (selectedId) await loadSelectedData(selectedId);
  };

  const formatDate = (value) => value ? new Date(value).toLocaleString() : "—";
  const jobStatusClass = (value) => {
    if (value === "completed") return "bg-emerald-50 text-emerald-700";
    if (value === "failed") return "bg-rose-50 text-rose-700";
    if (value === "processing") return "bg-amber-50 text-amber-700";
    return "bg-slate-100 text-slate-700";
  };

  return (
    <div className="flex min-h-screen bg-[#f4f6f3] text-slate-800">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
          <header className="flex flex-col justify-between gap-4 border-b border-[#dce4dc] pb-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9b8050]">Staff data management</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#183b2d] md:text-4xl">Google Sheets Integration</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Connect a Google account and configure controlled staff-record imports from your company spreadsheet.</p>
            </div>
            <button onClick={refreshAll} disabled={loading || mappingLoading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735] shadow-sm hover:bg-[#f8fbf8] disabled:opacity-50">
              <FontAwesomeIcon icon={faRotate} /> Refresh data
            </button>
          </header>

          {error && <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5" /><span>{error}</span></div>}
          {notice && <div role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><FontAwesomeIcon icon={faCircleCheck} className="mt-0.5" /><span>{notice}</span></div>}

          <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf2eb] text-[#24583b]"><FontAwesomeIcon icon={faFileExcel} size="lg" /></div>
                  <div>
                    <h2 className="font-semibold text-[#183b2d]">Google account</h2>
                    <p className="text-sm text-slate-500">Secure OAuth connection</p>
                  </div>
                </div>
                <span className={"rounded-full px-3 py-1 text-xs font-bold " + (status?.connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{loading ? "Checking…" : status?.connected ? "Connected" : "Not connected"}</span>
              </div>
              <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-slate-800">{status?.integration?.googleEmail || "No Google account linked"}</p>
                  <p className="mt-1 text-xs text-slate-500">{status?.integration?.connectedAt ? "Connected " + formatDate(status.integration.connectedAt) : "Connect the company Google account that has access to the source spreadsheet."}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!status?.connected ? (
                    <button onClick={connectGoogle} disabled={busy === "connect" || loading} className="inline-flex items-center gap-2 rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#153b2a] disabled:opacity-50"><FontAwesomeIcon icon={faLink} /> {busy === "connect" ? "Connecting…" : "Connect Google"}</button>
                  ) : (
                    <button onClick={disconnectGoogle} disabled={busy === "disconnect"} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><FontAwesomeIcon icon={faUnlink} /> Disconnect</button>
                  )}
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-[#183b2d] p-5 text-white shadow-sm md:p-6">
              <div className="flex items-center gap-2 text-[#d9c69b]"><FontAwesomeIcon icon={faShieldHalved} /><span className="text-xs font-bold uppercase tracking-[0.18em]">Data protection</span></div>
              <h2 className="mt-4 text-lg font-semibold">Controlled staff updates</h2>
              <p className="mt-2 text-sm leading-6 text-white/75">Employee ID is the required matching key. Sensitive identity, bank, role and employment-status fields are not available for spreadsheet mapping.</p>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
            <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div><h2 className="font-semibold text-[#183b2d]">Register a spreadsheet</h2><p className="mt-1 text-xs text-slate-500">Add the spreadsheet that contains your staff records.</p></div>
                <FontAwesomeIcon icon={faPlus} className="text-[#9b8050]" />
              </div>
              {!status?.connected && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">Connect a Google account before registering a spreadsheet.</p>}
              <form onSubmit={registerSpreadsheet} className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">Spreadsheet URL or ID
                  <input required value={spreadsheetForm.spreadsheetId} onChange={(e) => setSpreadsheetForm({ ...spreadsheetForm, spreadsheetId: e.target.value })} placeholder="Paste the Google Sheets URL or ID" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#47795a] focus:ring-2 focus:ring-[#47795a]/10" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Spreadsheet name <span className="font-normal text-slate-400">(optional)</span>
                  <input value={spreadsheetForm.spreadsheetName} onChange={(e) => setSpreadsheetForm({ ...spreadsheetForm, spreadsheetName: e.target.value })} placeholder="e.g. Company Staff Register" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#47795a]" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">Worksheet / tab
                    <input required value={spreadsheetForm.worksheetName} onChange={(e) => setSpreadsheetForm({ ...spreadsheetForm, worksheetName: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#47795a]" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Header row
                    <input type="number" min="1" max="100" required value={spreadsheetForm.headerRow} onChange={(e) => setSpreadsheetForm({ ...spreadsheetForm, headerRow: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#47795a]" />
                  </label>
                </div>
                <button type="submit" disabled={!status?.connected || busy === "register"} className="w-full rounded-xl bg-[#1d4935] px-4 py-3 text-sm font-semibold text-white hover:bg-[#153b2a] disabled:cursor-not-allowed disabled:opacity-40">{busy === "register" ? "Saving spreadsheet…" : "Register spreadsheet"}</button>
              </form>
            </div>

            <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div><h2 className="font-semibold text-[#183b2d]">Connected spreadsheets</h2><p className="mt-1 text-xs text-slate-500">Choose a source to configure its import mapping.</p></div>
                <span className="rounded-full bg-[#edf3ed] px-3 py-1 text-xs font-semibold text-[#315b40]">{(status?.spreadsheets || []).length} registered</span>
              </div>
              {loading ? <p className="py-8 text-center text-sm text-slate-400">Loading spreadsheet connections…</p> :
                !(status?.spreadsheets || []).length ? <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center"><FontAwesomeIcon icon={faFileExcel} className="text-2xl text-slate-300" /><p className="mt-3 text-sm font-medium text-slate-600">No spreadsheets registered yet</p><p className="mt-1 text-xs text-slate-400">Your connected sources will appear here.</p></div> :
                <div className="space-y-2">{status.spreadsheets.map((sheet) => <div key={sheet.id} className={"rounded-xl border p-3 transition " + (String(sheet.id) === String(selectedId) ? "border-[#73947b] bg-[#f1f6f1]" : "border-slate-100 hover:border-slate-300 hover:bg-slate-50")}><div className="flex items-center justify-between gap-3"><div className="min-w-0 flex-1"><a href={"https://docs.google.com/spreadsheets/d/" + encodeURIComponent(sheet.spreadsheetId) + "/edit"} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-semibold text-slate-800 underline decoration-transparent underline-offset-2 hover:text-[#24583b] hover:decoration-current">{sheet.spreadsheetName || "Untitled spreadsheet"} ↗</a><span className="mt-1 block text-xs text-slate-500">{sheet.worksheetName} · Header row {sheet.headerRow}</span></div><span className={"shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold " + (sheet.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{sheet.status}</span></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-slate-500">{String(sheet.id) === String(selectedId) ? "Currently selected for import setup" : "Not selected for import setup"}</span><button type="button" onClick={() => { setSelectedId(String(sheet.id)); setTimeout(() => document.getElementById("spreadsheet-mapping")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); }} aria-pressed={String(sheet.id) === String(selectedId)} className="rounded-lg border border-[#cbd8cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#234735] hover:bg-[#f7faf7]">{String(sheet.id) === String(selectedId) ? "View mapping" : "Configure mapping"}</button></div></div>)}</div>}
            </div>
          </section>

          <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b8050]">Direct spreadsheet import</p><h2 className="mt-1 text-xl font-semibold text-[#183b2d]">Import data exactly as it is</h2><p className="mt-1 text-sm text-slate-500">Preserves original column order, headings and cell values. No field mapping or renaming.</p></div>
              <button type="button" onClick={importSpreadsheetAsIs} disabled={!selectedId || !status?.connected || busy === "raw-import"} className="rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#153b2a] disabled:cursor-not-allowed disabled:opacity-40">{busy === "raw-import" ? "Importing…" : rawImport ? "Refresh imported data" : "Import data as-is"}</button>
            </div>
            <p className="mt-3 rounded-xl bg-[#f7f8f5] p-3 text-xs leading-5 text-slate-600">This stores a separate copy of the selected worksheet. It does not update employee profiles or alter your Google Sheet. Imported content is available to authorised administrators.</p>
            {rawImportLoading ? <p className="py-6 text-center text-sm text-slate-400">Loading saved spreadsheet data…</p> : rawImport ? (
              <div className="mt-5">
                <div className="mb-3 flex flex-wrap gap-2 text-xs text-slate-500"><span className="rounded-full bg-[#edf3ed] px-3 py-1">{rawImport.rowCount} rows</span><span className="rounded-full bg-[#edf3ed] px-3 py-1">{rawImport.columnCount} columns</span><span className="rounded-full bg-slate-100 px-3 py-1">Last imported: {formatDate(rawImport.importedAt)}</span></div>
                <div className="max-h-[520px] overflow-auto rounded-xl border border-slate-200"><table className="w-full min-w-max border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600"><tr>{(rawImport.headers || []).map((heading, index) => <th key={index} className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 font-semibold">{heading === "" ? " " : String(heading)}</th>)}</tr></thead>
                  <tbody>{(rawImport.rows || []).map((row, rowIndex) => <tr key={rowIndex} className="border-b border-slate-100 last:border-0">{Array.from({ length: rawImport.columnCount || 0 }, (_, colIndex) => <td key={colIndex} className="max-w-[280px] whitespace-nowrap border-r border-slate-100 px-3 py-2.5 text-slate-700">{row?.[colIndex] === undefined || row?.[colIndex] === null ? "" : String(row[colIndex])}</td>)}</tr>)}</tbody>
                </table></div>
              </div>
            ) : <p className="py-6 text-center text-sm text-slate-400">No saved import yet. Select a spreadsheet and click Import data as-is.</p>}
          </section>
          <section id="spreadsheet-mapping" className="scroll-mt-6 rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b8050]">Field configuration</p><h2 className="mt-1 text-xl font-semibold text-[#183b2d]">Column mapping</h2><p className="mt-1 text-sm text-slate-500">{selectedSpreadsheet ? selectedSpreadsheet.spreadsheetName || "Selected spreadsheet" : "Select a registered spreadsheet to configure mappings."}</p></div>
              <div className="flex flex-wrap gap-2">
                <button onClick={inspectSelectedSpreadsheet} disabled={!selectedId || inspectionLoading || mappingLoading} className="inline-flex items-center gap-2 rounded-xl border border-[#9bb7a0] bg-[#f1f6f1] px-3 py-2 text-sm font-semibold text-[#234735] hover:bg-[#e8f0e8] disabled:opacity-40"><FontAwesomeIcon icon={faRotate} /> {inspectionLoading ? "Detecting…" : "Auto-detect spreadsheet"}</button>
                <button onClick={addMapping} disabled={!selectedId || mappingLoading || mappings.length >= 40} className="inline-flex items-center gap-2 rounded-xl border border-[#cbd8cd] px-3 py-2 text-sm font-semibold text-[#234735] hover:bg-[#f7faf7] disabled:opacity-40"><FontAwesomeIcon icon={faPlus} /> Add column</button>
                <button onClick={saveMappings} disabled={!selectedId || !mappings.length || busy === "mappings" || mappingLoading} className="rounded-xl bg-[#1d4935] px-4 py-2 text-sm font-semibold text-white hover:bg-[#153b2a] disabled:opacity-40">{busy === "mappings" ? "Saving…" : "Save mapping"}</button>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-[#f7f8f5] p-3 text-xs leading-5 text-slate-600"><strong className="text-[#244b35]">Important:</strong> Enter the spreadsheet header exactly as it appears in row {selectedSpreadsheet?.headerRow || 1}. Use the exact source header as it appears in your worksheet. Employee ID is optional when saving a mapping. A reliable unique identifier is still required before staff records can be synchronised safely.</div>
            {inspection && <div className="mt-5 rounded-xl border border-[#dce5dc] bg-[#f8faf7] p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div><h3 className="font-semibold text-[#183b2d]">Automatic detection results</h3><p className="mt-1 text-xs text-slate-500">{inspection.spreadsheetName} · {(inspection.worksheets || []).length} worksheet(s) scanned</p></div>
                <label className="text-xs font-semibold text-slate-600">Worksheet
                  <select value={detectedWorksheet} onChange={(e) => {
                    const title = e.target.value;
                    setDetectedWorksheet(title);
                    const sheet = (inspection.worksheets || []).find((item) => item.title === title);
                    if (sheet?.detected) setMappings(sheet.mappings || []);
                  }} className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal">
                    {(inspection.worksheets || []).map((sheet) => <option key={sheet.title} value={sheet.title}>{sheet.title}{sheet.employeeIdFound ? " · Employee ID found" : sheet.detected ? " · Headers found" : " · No header detected"}</option>)}
                  </select>
                </label>
              </div>
              {(() => {
                const sheet = (inspection.worksheets || []).find((item) => item.title === detectedWorksheet);
                if (!sheet) return <p className="mt-4 text-sm text-slate-500">No worksheet selected.</p>;
                return <div className="mt-4">
                  <div className="mb-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-white px-3 py-1 text-slate-600">Header row: {sheet.headerRow || "Not detected"}</span>
                    <span className={"rounded-full px-3 py-1 " + (sheet.employeeIdFound ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{sheet.employeeIdFound ? "Employee ID recognised" : "Employee ID optional · not detected"}</span>
                    <span className="rounded-full bg-white px-3 py-1 text-slate-600">{(sheet.mappings || []).length} field matches</span>
                  </div>
                  {sheet.headers?.length > 0 && <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{sheet.headers.map((header, index) => <th key={index} className="px-3 py-2 font-semibold">{header || "Unnamed column"}</th>)}</tr></thead><tbody>{(sheet.sampleRows || []).map((row, rowIndex) => <tr key={rowIndex} className="border-t border-slate-100">{sheet.headers.map((header, colIndex) => <td key={colIndex} className="max-w-[220px] truncate px-3 py-2 text-slate-600">{row[colIndex] || "—"}</td>)}</tr>)}</tbody></table></div>}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">Detected matches are suggestions. Employee ID is optional for saving setup; synchronisation still needs a reliable staff-matching key.</p>
                    <button type="button" onClick={applyDetectedStructure} disabled={!sheet.detected || busy === "apply-detected"} className="rounded-lg bg-[#1d4935] px-4 py-2 text-xs font-semibold text-white hover:bg-[#153b2a] disabled:opacity-40">{busy === "apply-detected" ? "Applying…" : "Apply detected structure"}</button>
                  </div>
                </div>;
              })()}
            </div>}
            {mappingLoading ? <p className="py-8 text-center text-sm text-slate-400">Loading mappings…</p> : !selectedId ? <p className="py-10 text-center text-sm text-slate-400">Register or select a spreadsheet to begin.</p> : !mappings.length ? <p className="py-10 text-center text-sm text-slate-400">No mappings saved. Add the columns you want to import.</p> :
              <div className="mt-5 space-y-3">{mappings.map((mapping, index) => <div key={index} className="grid gap-3 rounded-xl border border-slate-100 p-3 md:grid-cols-[1fr_1fr_auto_auto_auto] md:items-end">
                <label className="text-xs font-semibold text-slate-500">Spreadsheet header<input value={mapping.sourceColumn} onChange={(e) => updateMapping(index, "sourceColumn", e.target.value)} placeholder="e.g. Employee ID" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-[#47795a]" /></label>
                <label className="text-xs font-semibold text-slate-500">Staff system field<select value={mapping.targetField} onChange={(e) => updateMapping(index, "targetField", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-[#47795a]">{allowedFields.map((field) => <option key={field} value={field}>{TARGET_LABELS[field] || field}</option>)}</select></label>
                <label className="flex items-center gap-2 pb-2 text-xs text-slate-600"><input type="checkbox" checked={mapping.isEnabled} onChange={(e) => updateMapping(index, "isEnabled", e.target.checked)} /> Enabled</label>
                <label className="flex items-center gap-2 pb-2 text-xs text-slate-600"><input type="checkbox" checked={mapping.isRequired} onChange={(e) => updateMapping(index, "isRequired", e.target.checked)} /> Required</label>
                <button onClick={() => setMappings((current) => current.filter((_, i) => i !== index))} aria-label="Remove mapping" className="mb-1 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><FontAwesomeIcon icon={faTrash} /></button>
              </div>)}</div>}
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-400"><FontAwesomeIcon icon={faShieldHalved} /> BVN, NIN, bank details, roles and employment status are excluded from the mapping allowlist.</div>
          </section>

          <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
              <div><h2 className="text-xl font-semibold text-[#183b2d]">Sync activity</h2><p className="mt-1 text-sm text-slate-500">Refresh the saved copy with the latest data from every worksheet in the selected Google spreadsheet.</p></div>
              <button type="button" onClick={importSpreadsheetAsIs} disabled={!selectedId || !status?.connected || busy === "raw-import"} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#153b2a] disabled:cursor-not-allowed disabled:opacity-40"><FontAwesomeIcon icon={faCloudArrowUp} /> {busy === "raw-import" ? "Syncing…" : "Sync Now"}</button>
            </div>
            <div className="mt-4 rounded-xl border border-[#dce5dc] bg-[#f5f8f4] p-3 text-xs leading-5 text-slate-600">Sync Now reads the latest Google Sheets data directly and refreshes the saved copy. It does not require column mappings or the background worker, and it does not update staff profiles.</div>
            {!selectedId ? <p className="py-8 text-center text-sm text-slate-400">Select a spreadsheet to view its sync activity.</p> : !jobs.length ? <p className="py-8 text-center text-sm text-slate-400">No sync requests have been made for this spreadsheet.</p> :
              <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400"><th className="px-3 py-3 font-semibold">Requested</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Rows read</th><th className="px-3 py-3 font-semibold">Created</th><th className="px-3 py-3 font-semibold">Updated</th><th className="px-3 py-3 font-semibold">Skipped</th><th className="px-3 py-3 font-semibold">Failed</th><th className="px-3 py-3 font-semibold">Details</th></tr></thead><tbody>{jobs.map((job) => <tr key={job.id} className="border-b border-slate-50 last:border-0"><td className="px-3 py-3 text-slate-600">{formatDate(job.createdAt)}</td><td className="px-3 py-3"><span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + jobStatusClass(job.status)}>{job.status}</span>{job.errorMessage && <p className="mt-1 max-w-xs text-xs text-rose-600">{job.errorMessage}</p>}</td><td className="px-3 py-3 tabular-nums">{job.rowsRead ?? 0}</td><td className="px-3 py-3 tabular-nums">{job.rowsCreated ?? 0}</td><td className="px-3 py-3 tabular-nums">{job.rowsUpdated ?? 0}</td><td className="px-3 py-3 tabular-nums">{job.rowsSkipped ?? 0}</td><td className="px-3 py-3 tabular-nums">{job.rowsFailed ?? 0}</td><td className="px-3 py-3"><button onClick={() => loadJobLogs(job.id)} className="text-xs font-semibold text-[#24583b] underline underline-offset-2 hover:text-[#183b2d]">View rows</button></td></tr>)}</tbody></table></div>}
              {selectedJobId && <div className="mt-5 border-t border-slate-100 pt-5">
                <div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-semibold text-[#183b2d]">Row-level audit · Job #{selectedJobId}</h3><button onClick={() => { setSelectedJobId(""); setSelectedJobLogs([]); setLogsTruncated(false); }} className="text-xs text-slate-400 hover:text-slate-700">Close</button></div>
                {logsLoading ? <p className="py-5 text-sm text-slate-400">Loading row details…</p> : !selectedJobLogs.length ? <p className="py-5 text-sm text-slate-400">No row-level log entries are available for this job yet.</p> :
                  <div className="max-h-80 overflow-auto rounded-xl border border-slate-100"><table className="w-full min-w-[620px] text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-400"><tr><th className="px-3 py-2">Sheet row</th><th className="px-3 py-2">Employee ID</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Result</th></tr></thead><tbody>{selectedJobLogs.map((log) => <tr key={log.id} className="border-t border-slate-50"><td className="px-3 py-2 tabular-nums">{log.rowNumber ?? "—"}</td><td className="px-3 py-2">{log.employeeCode || "—"}</td><td className="px-3 py-2"><span className={"rounded-full px-2 py-1 font-semibold " + (log.action === "updated" ? "bg-emerald-50 text-emerald-700" : log.action === "failed" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600")}>{log.action}</span></td><td className="px-3 py-2 text-slate-600">{log.message}</td></tr>)}</tbody></table></div>}
                {logsTruncated && <p className="mt-2 text-xs text-amber-700">Showing the first 500 row log entries. The job contains additional records.</p>}
              </div>}

          </section>

          <footer className="flex flex-col justify-between gap-2 border-t border-[#dce4dc] py-4 text-xs text-slate-400 sm:flex-row"><span>Staff Management · Google Sheets Integration</span><span>Admin access only · Changes are not deployed to production</span></footer>
        </div>
      </main>
    </div>
  );
}

export default GoogleSheets;
