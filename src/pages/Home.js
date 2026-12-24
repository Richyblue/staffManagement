import React, { useEffect, useState, useRef } from "react";
import Adminsidebar from '../components/Adminsidebar';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUserFriends } from '@fortawesome/free-solid-svg-icons/faUserFriends';
import { faRefresh } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import axios from "axios";

function Home({ embedded = false }) {
    const BASE_URL = process.env.REACT_APP_BASE_URL;
const [totalStaff, setTotalStaff] = useState(null);
    const [totalSuspended, setTotalSuspended] = useState(null);
     const [totalLeave, setTotalLeave] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
      const barRef = useRef(null);
  const pieRef = useRef(null);


    useEffect(() => {
    const token = localStorage.getItem("token"); // get token from localStorage

    axios
      .get(`${BASE_URL}api/v1/staffcount`, {
        headers: {
          Authorization: `Bearer ${token}`, // attach token
        },
      })
      .then((res) => {
        setTotalStaff(res.data.total); // matches { total: totalCount }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.response?.data?.message || err.message);
        setLoading(false);
      });
  }, []);

    useEffect(() => {
    const token = localStorage.getItem("token"); // get token from localStorage

    axios
      .get(`${BASE_URL}api/v1/staffsuspendedcount`, {
        headers: {
          Authorization: `Bearer ${token}`, // attach token
        },
      })
      .then((res) => {
        setTotalSuspended(res.data.suspendedCount); // matches { total: totalCount }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.response?.data?.message || err.message);
        setLoading(false);
      });
  }, []);

    useEffect(() => {
    const token = localStorage.getItem("token"); // get token from localStorage

    axios
      .get(`${BASE_URL}api/v1/Leavecount`, {
        headers: {
          Authorization: `Bearer ${token}`, // attach token
        },
      })
      .then((res) => {
        setTotalLeave(res.data.leaveCount); // matches { total: totalCount }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.response?.data?.message || err.message);
        setLoading(false);
      });
  }, []);


    useEffect(() => {
    axios.get(`${BASE_URL}api/v1/staffchart`)
      .then((res) => {
        const data = res.data;
        if (!window.Chart) return; // Make sure Chart.js is loaded

        // Destroy old charts if they exist (to prevent duplicates)
        if (barRef.current.chart) barRef.current.chart.destroy();
        if (pieRef.current.chart) pieRef.current.chart.destroy();

        // Bar Chart - Staff by Department
        barRef.current.chart = new window.Chart(barRef.current, {
          type: "bar",
          data: {
            labels: data.byDepartment.map((d) => d.language),
            datasets: [
              {
                label: "Staff Count",
                data: data.byDepartment.map((d) => d.count),
                backgroundColor: "#36a2eb",
              },
            ],
          },
          options: {
            responsive: true,
            plugins: {
              legend: { display: false },
              title: { display: true, text: "Staff by Department" },
            },
          },
        });

        // Pie Chart - Staff by Gender
        pieRef.current.chart = new window.Chart(pieRef.current, {
          type: "pie",
          data: {
            labels: data.byGender.map((g) => g.gender),
            datasets: [
              {
                data: data.byGender.map((g) => g.count),
                backgroundColor: ["#ff6384", "#36a2eb"],
              },
            ],
          },
          options: {
            responsive: true,
            plugins: {
              title: { display: true, text: "Staff by Gender" },
            },
          },
        });
      })
      .catch((err) => {
        console.error("Failed to load staff stats:", err);
      });
  }, []);

        return (
          <div className={embedded ? "w-full" : "flex min-h-screen bg-[#f5f7f4] text-slate-800"}>
            {!embedded && <Adminsidebar />}
            <main className="min-w-0 flex-1">
              <div className="mx-auto max-w-[1600px] space-y-6 p-4 md:p-8">
                <header className="rounded-3xl bg-[#173f31] px-6 py-7 text-white shadow-[0_18px_45px_rgba(23,63,49,.16)] md:px-8">
                  <p className="text-xs font-semibold uppercase tracking-[.24em] text-[#d7c49a]">People & operations</p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">Welcome to your dashboard</h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">Staff Management System · KAYZPLACE Barber Shop</p>
                </header>
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-[#e4eae3] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Terminated staff</p><p className="mt-3 text-3xl font-semibold text-[#173f31]">0</p><p className="mt-1 text-xs text-slate-400">No termination count endpoint connected</p></div>
                  <Link to="/alldata" className="rounded-2xl border border-[#e4eae3] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)] transition hover:-translate-y-0.5 hover:shadow-lg"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total staff</p><p className="mt-3 text-3xl font-semibold text-[#173f31]">{loading?"…":totalStaff??0}</p><p className="mt-1 text-xs text-[#9b8050]">View staff directory →</p></Link>
                  <div className="rounded-2xl border border-[#e4eae3] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Suspended staff</p><p className="mt-3 text-3xl font-semibold text-[#173f31]">{loading?"…":totalSuspended??0}</p><p className="mt-1 text-xs text-slate-400">Current suspension count</p></div>
                  <Link to="/leave" className="rounded-2xl border border-[#e4eae3] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)] transition hover:-translate-y-0.5 hover:shadow-lg"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Staff on leave</p><p className="mt-3 text-3xl font-semibold text-[#173f31]">{loading?"…":totalLeave??0}</p><p className="mt-1 text-xs text-[#9b8050]">View leave records →</p></Link>
                </section>
                {error&&<p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              </div>
            </main>
          </div>
        );
    
}

export default Home;
