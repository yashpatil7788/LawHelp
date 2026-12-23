import { Link, Route, Routes } from "react-router-dom";
import Auth from "./pages/Auth.jsx";
import SearchLawyers from "./components/SearchLawyers.jsx";
import "./App.css";
import HomePage from "./pages/Home.jsx";
import DocAnalyzer from "./components/DocAnalyzer.jsx";
import Chatbot from "./components/Chatbot.jsx";
import LawyerProfileSetup from "./components/LawyerProfileSetup.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx"; // Adjust path as needed
import Dictionary from "./components/Dictionary.jsx";
import UserProfile from "./components/UserProfile.jsx";
import UploadCaseFile from "./components/UploadCaseFile.jsx";
import CivicTools from "./components/CivicTools.jsx";

function PendingService({ name }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-teal-50 p-6">
      <section className="max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">{name} is unavailable</h1>
        <p className="my-4 text-slate-700">This service is awaiting setup. You can still browse the legal library and search for lawyers.</p>
        <Link className="text-teal-700 underline" to="/">Back to LawHelp</Link>
      </section>
    </main>
  );
}

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/auth" element={<Auth />} />
      <Route path="/" element={<HomePage />} />
      <Route path="/dict" element={<Dictionary />} />
      <Route
        path="/civic-tools"
        element={
          <ProtectedRoute>
            <CivicTools />
          </ProtectedRoute>
        }
      />
      {/* Protected routes */}
      <Route
        path="/doc"
        element={
          <ProtectedRoute>
            {import.meta.env.LAWHELP_PDF ? <DocAnalyzer /> : <PendingService name="Document analysis" />}
          </ProtectedRoute>
        }
      />
      <Route
        path="/upload"
        element={
          <ProtectedRoute>
            {import.meta.env.LAWHELP_PDF ? <UploadCaseFile /> : <PendingService name="Case monitoring" />}
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            {import.meta.env.LAWHELP_CHAT ? <Chatbot /> : <PendingService name="The AI assistant" />}
          </ProtectedRoute>
        }
      />
       <Route
        path="/user"
        element={
          <ProtectedRoute>
            <UserProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/search-lawyers"
        element={
          <ProtectedRoute>
            <SearchLawyers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lawyer-profile-update"
        element={
          <ProtectedRoute>
            <LawyerProfileSetup />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;
