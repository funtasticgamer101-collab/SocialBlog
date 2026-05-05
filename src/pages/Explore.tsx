import { useState, useEffect } from 'react';
import { collection, query, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PageTransition } from '../components/PageTransition';
import { User, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';

export default function Explore() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(50));
        const snaps = await getDocs(q);
        setUsers(snaps.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Failed to fetch users", err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const filteredUsers = users.filter(u => 
    u.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <PageTransition>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Explore Network</h1>
            <p className="text-slate-500 mt-1">Discover other professionals and projects.</p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search users..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3,4,5,6].map(i => <div key={i} className="h-48 bg-slate-200 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredUsers.map((u, index) => (
              <motion.div 
                key={u.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:border-indigo-200 hover:shadow-md transition group"
              >
                <div 
                  className="h-20 bg-gradient-to-r from-indigo-500 to-purple-600 bg-cover bg-center"
                  style={{ backgroundImage: u.headerURL ? `url(${u.headerURL})` : undefined }}
                />
                <div className="px-6 pb-6 -mt-10 flex flex-col items-center">
                  <Link to={`/profile/${u.id}`} className="block relative z-10">
                    <div className="w-20 h-20 rounded-xl border-4 border-white bg-slate-100 overflow-hidden mb-3 shadow-sm group-hover:scale-105 transition-transform">
                      <img 
                        src={u.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.id}`} 
                        alt="Profile" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </Link>
                  <Link to={`/profile/${u.id}`} className="font-bold text-slate-800 text-center hover:text-indigo-600 transition truncate w-full">
                    {u.displayName || 'Unknown User'}
                  </Link>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2 text-center h-8">
                    {u.bio || "No biography provided."}
                  </p>
                  
                  <Link to={`/profile/${u.id}`} className="mt-4 w-full">
                    <Button variant="outline" className="w-full text-xs font-bold bg-slate-50">View Profile</Button>
                  </Link>
                </div>
              </motion.div>
            ))}
            {filteredUsers.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500 bg-white border border-slate-200 rounded-xl shadow-sm">
                No users found.
              </div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
