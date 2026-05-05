import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, updateDoc, deleteDoc, setDoc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { AlertCircle, Check, Trash2, LayoutDashboard, Users, ShieldAlert } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { motion, AnimatePresence } from 'framer-motion';

export default function Admin() {
  const { user, isAdmin } = useAuth();
  const [flaggedPosts, setFlaggedPosts] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'queue' | 'users'>('queue');

  useEffect(() => {
    if (tab === 'queue') fetchFlagged();
    if (tab === 'users') fetchUsers();
  }, [tab]);

  const fetchFlagged = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'posts'),
        where('status', '==', 'flagged')
      );
      const snaps = await getDocs(q);
      setFlaggedPosts(snaps.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error(e);
      toast.error('Failed to load flagged posts');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
      const snaps = await getDocs(q);
      setUsers(snaps.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {
      console.error(e);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const approvePost = async (postId: string) => {
    try {
      await updateDoc(doc(db, 'posts', postId), { status: 'published', updatedAt: Date.now() });
      toast.success('Post approved');
      setFlaggedPosts(flaggedPosts.filter(p => p.id !== postId));
    } catch (e) {
      console.error(e);
      toast.error('Failed to approve');
    }
  };

  const hardDeletePost = async (postId: string) => {
    if (!confirm('Are you sure you want to permanently delete this post?')) return;
    try {
      await deleteDoc(doc(db, 'posts', postId));
      toast.success('Post permanently deleted');
      setFlaggedPosts(flaggedPosts.filter(p => p.id !== postId));
    } catch (e) {
      console.error(e);
      toast.error('Failed to delete post');
    }
  };

  const banUserAndIP = async (uid: string, ip?: string) => {
    if (!confirm('Are you sure you want to ban this user and their IP address?')) return;
    try {
      await setDoc(doc(db, 'banned_users', uid), { bannedAt: Date.now(), by: user?.uid });
      if (ip) {
        await setDoc(doc(db, 'banned_ips', ip), { bannedAt: Date.now(), by: user?.uid, uid });
      }
      toast.success('User and IP restricted.');
    } catch(e) {
      console.error(e);
      toast.error('Failed to ban user.');
    }
  };

  const deleteUserRecord = async (uid: string) => {
    if (!confirm('Permanently delete user display record? (Auth account remains active unless banned)')) return;
    try {
      await deleteDoc(doc(db, 'users', uid));
      toast.success('User record deleted.');
      setUsers(users.filter(u => u.id !== uid));
    } catch(e) {
      console.error(e);
      toast.error('Failed to delete user record.');
    }
  };

  if (!isAdmin) return <PageTransition><div className="text-center py-12">Access Denied</div></PageTransition>;

  return (
    <PageTransition>
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center">
          <LayoutDashboard className="w-8 h-8 text-indigo-600 mr-3 shrink-0" />
          <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Admin Dashboard</h1>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-lg">
          <button 
            onClick={() => setTab('queue')}
            className={`px-4 py-2 text-sm font-bold rounded-md transition ${tab === 'queue' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Review Queue
          </button>
          <button 
            onClick={() => setTab('users')}
            className={`px-4 py-2 text-sm font-bold rounded-md transition ${tab === 'users' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Users List
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div 
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
        >
          {tab === 'queue' && (
            <>
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center">
                <AlertCircle className="w-5 h-5 text-amber-500 mr-2" />
                <h2 className="text-lg font-bold text-slate-800">Review Queue (Posts)</h2>
              </div>
              
              {loading ? (
                <div className="p-6 text-slate-500 text-sm">Loading queue...</div>
              ) : flaggedPosts.length === 0 ? (
                <div className="p-16 text-center text-slate-500 flex flex-col items-center">
                  <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mb-4 border border-green-100">
                    <Check className="w-8 h-8 text-green-500" />
                  </div>
                  <p className="text-lg font-bold text-slate-800">All caught up!</p>
                  <p className="text-sm mt-1">No pending flagged content.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {flaggedPosts.map(post => (
                    <div key={post.id} className="p-6 hover:bg-slate-50 transition">
                      <div className="flex justify-between items-start">
                        <div className="flex-1 pr-8">
                          <h3 className="text-lg font-bold text-slate-800 mb-1">{post.title}</h3>
                          <p className="text-[10px] uppercase tracking-widest text-amber-600 font-bold mb-3 flex items-center">
                            <AlertCircle className="w-3 h-3 mr-1" /> Flagged for human review
                          </p>
                          <div className="bg-slate-100 p-4 rounded-lg border border-slate-200 text-sm text-slate-700 mb-4 whitespace-pre-wrap leading-relaxed shadow-inner">
                            {post.content}
                          </div>
                          <p className="text-xs text-slate-400 font-medium">
                            Author ID: <span className="font-mono">{post.authorId}</span> &bull; Created {formatDistanceToNow(post.createdAt)} ago
                          </p>
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <Button onClick={() => approvePost(post.id)} className="bg-emerald-600 hover:bg-emerald-700 shadow-md">
                            <Check className="w-4 h-4 mr-2" />
                            Approve
                          </Button>
                          <Button onClick={() => hardDeletePost(post.id)} variant="destructive" className="shadow-md text-white bg-rose-600 hover:bg-rose-700">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'users' && (
            <>
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center">
                <Users className="w-5 h-5 text-indigo-500 mr-2" />
                <h2 className="text-lg font-bold text-slate-800">User Management</h2>
              </div>

              {loading ? (
                <div className="p-6 text-slate-500 text-sm">Loading users...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-500 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3">User</th>
                        <th className="px-6 py-3">Email & UID</th>
                        <th className="px-6 py-3">Last IP</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map(u => (
                        <tr key={u.id} className="hover:bg-slate-50 transition">
                          <td className="px-6 py-4 font-bold text-slate-800">
                            {u.displayName || 'Unnamed'}
                          </td>
                          <td className="px-6 py-4 text-slate-600">
                            <div className="truncate w-48">{u.email}</div>
                            <div className="font-mono text-[10px] text-slate-400 mt-1">{u.id}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded text-slate-600">
                              {u.lastIp || 'Unknown'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                            <Button 
                              onClick={() => banUserAndIP(u.id, u.lastIp)} 
                              variant="outline" 
                              size="sm" 
                              className="text-amber-600 border-amber-200 hover:bg-amber-50"
                            >
                              <ShieldAlert className="w-3 h-3 mr-1" /> Ban
                            </Button>
                            <Button 
                              onClick={() => deleteUserRecord(u.id)} 
                              variant="destructive" 
                              size="sm" 
                              className="bg-rose-600"
                            >
                              <Trash2 className="w-3 h-3 h-3 mr-1" /> Delete
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

        </motion.div>
      </AnimatePresence>
    </div>
    </PageTransition>
  );
}
