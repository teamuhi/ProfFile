import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ChatProvider } from "./contexts/ChatContext";
import { ChatbotProvider } from "./contexts/ChatbotContext";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleBasedRedirect from "./components/RoleBasedRedirect";
import ChatbotWidget from "./components/ChatbotWidget";
import HomePage from "./pages/HomePage";
import DataPage from "./pages/DataPage";
import SignInPage from "./pages/SignInPage";
import SavedDocsPage  from "./pages/SavedDocsPage";
import DocumentPreview from "./pages/DocumentPreview";
import SettingsPage from "./pages/SettingsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";

import Autofilled from "./pages/Autofilled";
import FirstTimeSetup from "./pages/FirstTimeSetup";

import AdminPanel from "./pages/AdminPanel";
import SASettings from "./pages/SASettings";
import SASavedDocs from "./pages/SASavedDocs";
import SAData from "./pages/SAData";
import TemplateManagementPage from "./pages/TemplateManagementPage";
import AdminTrackingPage from "./pages/AdminTrackingPage";
import DocumentTrackingPage from "./pages/DocumentTrackingPage";
import JourneyPage from "./pages/JourneyPage";
import AdminDeletePage from "./pages/AdminDeletePage";

import "./App.css";

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ChatProvider>
          <ChatbotProvider>
            <Router>
              <div className="main-container">
              <Routes>
            {/* Public Routes */}
            <Route path="/signInPage" element={<SignInPage />} />
            
            {/* First Time Setup Route - Authenticated but profile incomplete */}
            <Route 
              path="/first-time-setup" 
              element={
                <ProtectedRoute skipProfileCheck={true}>
                  <FirstTimeSetup />
                </ProtectedRoute>
              } 
            />

            {/* Root Route - Smart redirect based on profile completion and user role */}
            <Route 
             path="/" 
             element={
               <ProtectedRoute isRootRoute={true}>
                 <div />
               </ProtectedRoute>
             } 
           />

            {/* Super Admin Routes - Only accessible to 'sadmin' role */}
            <Route 
              path="/superadmin" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <AdminPanel />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/sa-settings" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <SASettings />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/sa-savedDocs" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <SASavedDocs />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/sa-data" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <SAData />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/sa-tracking" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <AdminTrackingPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/adminDelete" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <AdminDeletePage />
                </ProtectedRoute>
              } 
            />
            
            {/* User Routes - Only accessible to 'user' role */}
            <Route 
              path="/home" 
              element={
                <ProtectedRoute allowedRoles={["user", "sadmin"]}>
                  <HomePage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/data" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <DataPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/savedDocs" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <SavedDocsPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/tracking" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <DocumentTrackingPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/journey" 
              element={
                <ProtectedRoute allowedRoles={["user", "sadmin"]}>
                  <JourneyPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/settings" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <SettingsPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/announcements" 
              element={
                <ProtectedRoute allowedRoles={["user", "sadmin"]}>
                  <AnnouncementsPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/document-preview/:documentId" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <DocumentPreview />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/autofilled" 
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <Autofilled />
                </ProtectedRoute>
              } 
            />
            
            {/* Template Management - sadmin only */}
            <Route 
              path="/template-management" 
              element={
                <ProtectedRoute allowedRoles={["sadmin"]}>
                  <TemplateManagementPage />
                </ProtectedRoute>
              } 
            />
          </Routes>
        </div>
        {/* Chatbot Widget - Available for authenticated users */}
        <ChatbotWidget />
      </Router>
            </ChatbotProvider>
          </ChatProvider>
        </ThemeProvider>
      </AuthProvider>
    );
  }

  export default App;