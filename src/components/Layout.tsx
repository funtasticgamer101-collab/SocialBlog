import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Button } from './ui/Button';
import { LogOut, User, LayoutDashboard, Check, Home, Compass, Settings } from 'lucide-react';
import { cn } from '../lib/utils';
import { ReactNode } from 'react';

export function Layout({ children }: { children: ReactNode }) {
  const { user, profile, isAdmin, signInWithGoogle, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navLinks = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Explore', path: '/explore', icon: Compass },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans mb-16 sm:mb-0">
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm shrink-0">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition active:scale-95">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-800 hidden sm:inline">SocialBlog</span>
            </Link>
            
            {/* Desktop Navigation Links */}
            <div className="hidden sm:flex gap-6 text-sm font-bold text-slate-500">
              {navLinks.map(link => (
                <Link 
                  key={link.path} 
                  to={link.path} 
                  className={cn("hover:text-slate-800 transition py-2", location.pathname === link.path && "text-indigo-600")}
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <span className="uppercase tracking-widest text-[10px]">Cloudflare</span>
              <Check className="w-4 h-4 text-emerald-500 stroke-[3]" />
            </div>
            {user ? (
              <>
                {isAdmin && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/admin')} className="hidden sm:flex">
                    <LayoutDashboard className="w-4 h-4 mr-2" />
                    Admin
                  </Button>
                )}
                <Link to={`/profile/${user.uid}`} className="flex items-center space-x-2 hover:bg-slate-100 p-1.5 rounded-full transition active:scale-95">
                  <img 
                    src={profile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} 
                    alt="Profile" 
                    className="w-8 h-8 rounded-full border-2 border-indigo-600"
                  />
                  <span className="hidden sm:inline text-sm font-bold text-slate-700 mr-1">
                    {profile?.displayName || 'User'}
                  </span>
                </Link>
                <Button variant="outline" size="sm" onClick={signOut} className="hidden sm:flex">
                  <LogOut className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              </>
            ) : (
              <Button onClick={signInWithGoogle} size="sm">Sign In</Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 overflow-x-hidden">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-center p-2 z-50 pb-safe">
        {navLinks.map(link => {
          const Icon = link.icon;
          const isActive = location.pathname === link.path;
          return (
            <Link 
              key={link.path}
              to={link.path} 
              className={cn(
                "flex flex-col items-center p-2 rounded-xl text-xs font-bold transition active:scale-90",
                isActive ? "text-indigo-600" : "text-slate-400"
              )}
            >
              <Icon className={cn("w-6 h-6 mb-1", isActive ? "fill-indigo-100" : "")} />
              {link.name}
            </Link>
          )
        })}
        {user ? (
          <>
            {isAdmin && (
               <Link 
                  to="/admin"
                  className={cn(
                    "flex flex-col items-center p-2 rounded-xl text-xs font-bold transition active:scale-90",
                    location.pathname === '/admin' ? "text-indigo-600" : "text-slate-400"
                  )}
                >
                  <LayoutDashboard className="w-6 h-6 mb-1" />
                  Admin
               </Link>
            )}
            <Link 
              to={`/profile/${user.uid}`}
              className={cn(
                "flex flex-col items-center p-2 rounded-xl text-xs font-bold transition active:scale-90",
                location.pathname.includes('/profile/') ? "text-indigo-600" : "text-slate-400"
              )}
            >
              <User className="w-6 h-6 mb-1" />
              Profile
            </Link>
            <button
               onClick={signOut}
               className="flex flex-col items-center p-2 rounded-xl text-xs font-bold transition active:scale-90 text-slate-400"
            >
              <LogOut className="w-6 h-6 mb-1" />
              Sign Out
            </button>
          </>
        ) : (
          <button
              onClick={signInWithGoogle}
              className="flex flex-col items-center p-2 rounded-xl text-xs font-bold transition active:scale-90 text-indigo-600"
          >
            <User className="w-6 h-6 mb-1" />
            Sign In
          </button>
        )}
      </nav>
    </div>
  );
}
