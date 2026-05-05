import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ThemeProvider } from './lib/ThemeContext';
import { Layout } from './components/Layout';
import { Toaster } from 'react-hot-toast';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

// Placeholders for pages
import Home from './pages/Home';
import Profile from './pages/Profile';
import PostDetails from './pages/PostDetails';
import Admin from './pages/Admin';
import Explore from './pages/Explore';
import Settings from './pages/Settings';

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading } = useAuth();
  if (loading) return null;
  if (!user || !isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function CloudflareSimulation({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 1500); // Simulate verification delay
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-800 font-sans p-4">
      <ShieldCheck className="w-20 h-20 text-emerald-500 mb-6" />
      <h1 className="text-2xl font-bold mb-2 text-center text-slate-900">Checking your browser before accessing SocialBlog.</h1>
      <p className="text-slate-500 mb-8 max-w-md text-center text-sm font-medium">
        This process is automatic. Your browser will redirect to your requested content shortly.
      </p>
      <div className="flex items-center text-slate-600 bg-white px-6 py-3 rounded-full shadow-sm border border-slate-200">
        <Loader2 className="w-5 h-5 mr-3 animate-spin text-indigo-600" />
        <span className="font-bold text-sm">Verifying security...</span>
      </div>
      <div className="mt-12 text-xs text-slate-400 font-medium tracking-widest uppercase">
        DDoS protection by Cloudflare
      </div>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route index element={<Home />} />
        <Route path="explore" element={<Explore />} />
        <Route path="settings" element={<Settings />} />
        <Route path="profile/:userId" element={<Profile />} />
        <Route path="post/:postId" element={<PostDetails />} />
        <Route 
          path="admin" 
          element={
            <AdminRoute>
              <Admin />
            </AdminRoute>
          } 
        />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  const [verified, setVerified] = useState(false);

  if (!verified) {
    return <CloudflareSimulation onComplete={() => setVerified(true)} />;
  }

  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Layout>
            <AnimatedRoutes />
          </Layout>
          <Toaster position="bottom-right" />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
