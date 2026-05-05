import { useAuth } from '../lib/AuthContext';
import { useTheme } from '../lib/ThemeContext';
import { Button } from '../components/ui/Button';
import { Settings as SettingsIcon, Moon, Sun, Trash2, ShieldAlert } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';

export default function Settings() {
  const { user, profile, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteProfile = async () => {
    if (!user) return;
    if (!confirm('Are you ABSOLUTELY sure you want to delete your profile? This cannot be undone.')) return;
    
    setIsDeleting(true);
    const toastId = toast.loading('Deleting profile...');
    
    try {
      await deleteDoc(doc(db, 'users', user.uid));
      toast.success('Profile deleted', { id: toastId });
      signOut();
      navigate('/');
    } catch (e) {
      console.error(e);
      toast.error('Failed to delete profile.', { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <PageTransition>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center mb-6">
          <SettingsIcon className="w-8 h-8 text-indigo-600 mr-3" />
          <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Settings</h1>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden divide-y divide-slate-100">
          
          {/* Appearance */}
          <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Appearance</h2>
              <p className="text-sm text-slate-500 mt-1">Customize the interface theme.</p>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-lg shrink-0">
              <button 
                onClick={() => setTheme('light')}
                className={`flex items-center px-4 py-2 text-sm font-bold rounded-md transition ${theme === 'light' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <Sun className="w-4 h-4 mr-2" /> Light
              </button>
              <button 
                onClick={() => setTheme('dark')}
                className={`flex items-center px-4 py-2 text-sm font-bold rounded-md transition ${theme === 'dark' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <Moon className="w-4 h-4 mr-2" /> Dark
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          {user && (
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-rose-50/30">
              <div>
                <h2 className="text-lg font-bold text-rose-800 flex items-center">
                  <ShieldAlert className="w-5 h-5 mr-2" /> Danger Zone
                </h2>
                <p className="text-sm text-rose-600/80 mt-1">Permanently delete your profile data from the public network.</p>
              </div>
              <Button 
                variant="destructive" 
                onClick={handleDeleteProfile} 
                className="shrink-0 bg-rose-600 hover:bg-rose-700 shadow-sm"
                disabled={isDeleting}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {isDeleting ? 'Deleting...' : 'Delete Profile'}
              </Button>
            </div>
          )}

          {!user && (
            <div className="p-6">
              <p className="text-slate-500 text-sm">Sign in to access account settings.</p>
            </div>
          )}

        </div>
      </div>
    </PageTransition>
  );
}
