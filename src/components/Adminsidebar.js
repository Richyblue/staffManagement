import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBriefcase, faChartArea, faChartColumn, faUserFriends, faList,
  faQrcode, faBars, faTimes, faTable, faCalculator, faChevronDown,
  faGaugeHigh, faFolderClosed, faWallet, faCalendarDays, faUsers, faRightFromBracket
} from "@fortawesome/free-solid-svg-icons";
import { Link, useLocation, useNavigate } from "react-router-dom";

const groups = [
  { title: "WORKFORCE", items: [
    { name: "Create User Account", link: "/register", icon: faUsers, adminOnly: true },
    { name: "Staff Directory", link: "/alldata", icon: faBriefcase },
    { name: "Suspended Staff", link: "/suspended", icon: faUsers },
    { name: "Leave Management", link: "/leave", icon: faCalendarDays },
    { name: "Customers", link: "/customer", icon: faUserFriends }
  ]},
  { title: "OPERATIONS", items: [
    { name: "Inventory", link: "/inventory", icon: faChartArea },
    { name: "Expenses", link: "/expenses", icon: faWallet },
    { name: "Files", link: "/files", icon: faFolderClosed },
    { name: "QR Code", link: "/qrcode", icon: faQrcode }
  ]},
  { title: "FINANCE & DATA", items: [
    { name: "Accounting Dashboard", link: "/accounting", icon: faCalculator },
    { name: "Staff Tips & Payouts", link: "/accounting/staff-tips", icon: faChartColumn },
    { name: "Audit Trail", link: "/accounting/audit-trail", icon: faList },
    { name: "Google Sheets", link: "/integrations", icon: faTable },
    { name: "Imported Spreadsheet Data", link: "/spreadsheet-data", icon: faTable }
  ]}
];

function AdminSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState({ WORKFORCE: true, OPERATIONS: true, "FINANCE & DATA": true });
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("intendedPath");
    setMobileOpen(false);
    navigate("/", { replace: true });
  };
  const isActive = path => location.pathname === path || (path !== "/accounting" && path !== "/dashboard" && location.pathname.startsWith(path + "/"));

  const navLink = (item) => (
    <Link key={item.link} to={item.link} onClick={() => setMobileOpen(false)}
      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200 ${isActive(item.link) ? "bg-[#e7eee8] text-[#173f31] shadow-sm" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
      <FontAwesomeIcon icon={item.icon} className={`w-4 ${isActive(item.link) ? "text-[#a88b56]" : "text-white/45 group-hover:text-[#d9c49a]"}`} />
      <span>{item.name}</span>
      {isActive(item.link) && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#b69a63]" />}
    </Link>
  );

  return (
    <>
      <button type="button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-[60] rounded-xl border border-[#dce5dc] bg-[#173f31] p-3 text-white shadow-lg md:hidden">
        <FontAwesomeIcon icon={faBars} />
      </button>
      {mobileOpen && <button aria-label="Close navigation overlay" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-[55] bg-black/50 md:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-[60] flex w-[270px] flex-col border-r border-white/10 bg-[#102d23] text-white shadow-2xl transition-transform duration-300 md:sticky md:top-0 md:z-30 md:h-screen md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.25em] text-[#c9b17f]">KAYZPLACE</p>
            <p className="mt-1 text-sm font-semibold tracking-wide text-white">STAFF MANAGEMENT</p>
            <p className="mt-1 text-[10px] text-white/45">Management workspace</p>
          </div>
          <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-white/60 hover:bg-white/10 md:hidden"><FontAwesomeIcon icon={faTimes} /></button>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <div>
            <p className="px-3 pb-2 text-[9px] font-bold tracking-[.22em] text-[#c9b17f]">OVERVIEW</p>
            <Link to="/dashboard" onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${location.pathname === "/dashboard" || location.pathname === "/home" ? "bg-[#e7eee8] text-[#173f31]" : "bg-white/5 text-white hover:bg-white/10"}`}>
              <FontAwesomeIcon icon={faGaugeHigh} className="w-4 text-[#b69a63]" /> Executive Dashboard
            </Link>
          </div>
          {groups.map(group => (
            <div key={group.title}>
              <button type="button" onClick={() => setExpanded(current => ({ ...current, [group.title]: !current[group.title] }))}
                className="flex w-full items-center justify-between px-3 pb-2 text-[9px] font-bold tracking-[.22em] text-[#c9b17f]">
                {group.title}<FontAwesomeIcon icon={faChevronDown} className={`transition-transform ${expanded[group.title] ? "rotate-180" : ""}`} />
              </button>
              {expanded[group.title] && <div className="space-y-1">{group.items.filter(item => !item.adminOnly || localStorage.getItem("role") === "Admin").map(navLink)}</div>}
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-4 py-4"><button type="button" onClick={handleLogout} className="mb-4 flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-semibold text-white/85 transition hover:border-[#c9b17f]/40 hover:bg-white/10 hover:text-white"><FontAwesomeIcon icon={faRightFromBracket} className="w-4 text-[#d9c49a]" /><span>Logout</span></button><p className="px-1 text-[10px] text-white/40">Secure administration workspace</p><p className="mt-1 px-1 text-[10px] font-semibold tracking-wider text-[#c9b17f]">LUXURY · CLARITY · CONTROL</p></div>
      </aside>
    </>
  );
}
export default AdminSidebar;
