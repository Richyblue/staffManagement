import { BrowserRouter as Router, Route, Routes, } from "react-router-dom";
import './App.css';
import './index.css';
import Dashboard from './pages/Dashboard';
import Login from './auth/login';
import Register from './auth/Register';
import AdminRoute from './AdminRoute';
import Datas from './pages/Datas';
import ProtectedRoute from './ProtectedRoute';
import Suspended from './pages/Suspended';
import Inventory from './pages/Inventory';
import Expensis from './pages/Expensis';
import Customer from './pages/Customer';
import Files from './pages/Files';
import Leave from './pages/Leave';
import Editpersonal from './pages/Editpersonal';
import Editfamily from './pages/Editfamily';
import Editextended from './pages/Editextended';
import Editfriend from './pages/Editfriend';
import Editbank from './pages/Editbank';
import QRCodeGenerator from './Qrcode/Qrcode';
import Staff from './Qrcode/Staff';
import Nextstaff from './Qrcode/Nextstaff';
import CustomerForm from './Qrcode/Customer';
import LeaveForm from './Qrcode/Leaveform';
import Staffcongrate from './Qrcode/Staffcongrate';
import CheckEmail from './Qrcode/Startform';
import Editexpenses from './pages/Editexpenses';
import Editinventry from './pages/Editinventry';
import Guarrantors from './Qrcode/Guarrantors';
import GoogleSheets from './pages/GoogleSheets';
import ImportedSheets from './pages/ImportedSheets';
import Accounting from './pages/Accounting';
import AccountingImport from './pages/AccountingImport';
import AccountingWorkbookReview from './pages/AccountingWorkbookReview';
import AccountingStaffTips from './pages/AccountingStaffTips';
import AccountingAuditTrail from './pages/AccountingAuditTrail';

function App() {
  return (
    <Router>
    <div className="App">
      <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<AdminRoute><Register /></AdminRoute>} />
      <Route path='/home' element={<ProtectedRoute><Dashboard /></ProtectedRoute>}/>
      <Route path='/dashboard' element={<ProtectedRoute><Dashboard /></ProtectedRoute>}/>
      <Route path='/alldata' element={<ProtectedRoute><Datas /></ProtectedRoute>}/>
      <Route path='/suspended' element={<ProtectedRoute><Suspended /></ProtectedRoute>}/>
      <Route path='/inventory' element={<ProtectedRoute><Inventory /></ProtectedRoute>}/>
      <Route path='/expenses' element={<ProtectedRoute><Expensis /></ProtectedRoute>}/>
      <Route path='/customer' element={<ProtectedRoute><Customer /></ProtectedRoute>}/>
      <Route path='/files' element={<ProtectedRoute><Files /></ProtectedRoute>}/>
      <Route path='/leave' element={<ProtectedRoute><Leave /></ProtectedRoute>}/>
      <Route path='/integrations' element={<ProtectedRoute><GoogleSheets /></ProtectedRoute>}/>
      <Route path='/spreadsheet-data' element={<ProtectedRoute><ImportedSheets /></ProtectedRoute>}/>
      <Route path='/accounting' element={<ProtectedRoute><Accounting /></ProtectedRoute>}/>
      <Route path='/accounting/import' element={<ProtectedRoute><AccountingImport /></ProtectedRoute>}/>
      <Route path='/accounting/workbook-review' element={<ProtectedRoute><AccountingWorkbookReview /></ProtectedRoute>}/>
      <Route path='/accounting/staff-tips' element={<ProtectedRoute><AccountingStaffTips /></ProtectedRoute>}/>
      <Route path='/accounting/audit-trail' element={<ProtectedRoute><AccountingAuditTrail /></ProtectedRoute>}/>
      <Route path='/editp/:id' element={<ProtectedRoute><Editpersonal /></ProtectedRoute>}/>
      <Route path='/editparent/:id' element={<ProtectedRoute><Editfamily /></ProtectedRoute>}/>
      <Route path='/editextended/:id' element={<ProtectedRoute><Editextended /></ProtectedRoute>}/>
      <Route path='/editfriend/:id' element={<ProtectedRoute><Editfriend /></ProtectedRoute>}/>
      <Route path='/editbank/:id' element={<ProtectedRoute><Editbank /></ProtectedRoute>}/>
      <Route path='/qrcode' element={<ProtectedRoute><QRCodeGenerator /></ProtectedRoute>}/>
      <Route path='/staff-form' element={<Staff />}/>
      <Route path='/staff-form-next/:staffId' element={<Nextstaff />}/>
      <Route path='/customer-form' element={<CustomerForm />}/>
      <Route path='/leave-form' element={<LeaveForm />}/>
      <Route path='/staff-success' element={<Staffcongrate />}/>
      <Route path='/start' element={<CheckEmail />}/>
      <Route path='/editexpenses/:id' element={<ProtectedRoute><Editexpenses /></ProtectedRoute>}/>
      <Route path='/editinventory/:id' element={<ProtectedRoute><Editinventry /></ProtectedRoute>}/>
      <Route path='/gurantors/:staffId' element={<Guarrantors />}/>
      </Routes>
    </div>
    </Router>
  );
}

export default App;
