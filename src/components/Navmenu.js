import React from "react";
import { Link, useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHouse, faChevronRight, faShieldHalved } from "@fortawesome/free-solid-svg-icons";

const PAGE_LABELS = {
  "/alldata": "Staff Directory",
  "/suspended": "Suspended Staff",
  "/inventory": "Inventory Management",
  "/expenses": "Expense Management",
  "/customer": "Customer Management",
  "/files": "Staff Files",
  "/leave": "Leave Management",
  "/integrations": "Google Sheets Integration",
  "/spreadsheet-data": "Imported Spreadsheet Data",
  "/accounting": "Accounting Dashboard",
  "/accounting/import": "Accounting Import",
  "/accounting/workbook-review": "Workbook Review",
  "/accounting/staff-tips": "Staff Tips & Payouts",
  "/accounting/audit-trail": "Accounting Audit Trail"
};

export default function Navmenu() {
  const location = useLocation();
  const label = PAGE_LABELS[location.pathname] || "Management Workspace";
  return (
    <header className="sticky top-0 z-20 flex min-h-[66px] items-center justify-between border-b border-[#e2e9e2] bg-white/90 px-5 py-3 backdrop-blur-xl md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Link to="/dashboard" aria-label="Executive dashboard" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#edf3ed] text-[#173f31]">
          <FontAwesomeIcon icon={faHouse} />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#9b8050]">
            <span>Management workspace</span><FontAwesomeIcon icon={faChevronRight} className="text-[8px]" /><span className="truncate">{label}</span>
          </div>
          <p className="mt-0.5 truncate text-sm font-semibold text-[#173f31]">{label}</p>
        </div>
      </div>
      <div className="hidden items-center gap-2 rounded-full border border-[#e2e9e2] bg-[#f7faf7] px-3 py-2 text-[10px] font-semibold tracking-wide text-[#567060] sm:flex">
        <FontAwesomeIcon icon={faShieldHalved} className="text-[#a88b56]" /> SECURE WORKSPACE
      </div>
    </header>
  );
}
