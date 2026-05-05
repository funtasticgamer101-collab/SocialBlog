import { useState, useEffect, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, getDoc, doc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { moderateContent } from '../lib/ai';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';
import { MessageSquare, Heart, AlertTriangle, Search, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageTransition } from '../components/PageTransition';

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setPosts([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'posts'), 
      where('status', '==', 'published')
    );
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const fetchedPosts = await Promise.all(snapshot.docs.map(async (d) => {
        const postData = d.data();
        let authorData = null;
        if (postData.authorId) {
          try {
            const authorSnap = await getDoc(doc(db, 'users', postData.authorId));
            if (authorSnap.exists()) authorData = authorSnap.data();
          } catch(e) {}
        }
        return { id: d.id, ...postData, author: authorData };
      }));
      
      fetchedPosts.sort((a: any, b: any) => b.createdAt - a.createdAt);
      setPosts(fetchedPosts);
      setLoading(false);
    }, (error) => {
      console.error("Home feed error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  const handlePost = async () => {
    if (!user) return toast.error('You must be signed in to post.');
    if (!title.trim() || !content.trim()) return toast.error('Title and content are required.');

    setIsPublishing(true);
    const toastId = toast.loading('Evaluating content safely...');

    try {
      const moderation = await moderateContent('post', content, title);
      
      if (moderation.action === 'delete') {
        toast.error('Post rejected: Violates terms of service.', { id: toastId });
        setIsPublishing(false);
        return;
      }
      
      if (moderation.action === 'flag') {
        toast.success('Post submitted for review.', { id: toastId });
      } else {
        toast.success('Post published safely!', { id: toastId });
      }

      await addDoc(collection(db, 'posts'), {
        authorId: user.uid,
        title: title.trim(),
        content: content.trim(),
        status: moderation.action === 'flag' ? 'flagged' : 'published',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      setTitle('');
      setContent('');
    } catch (err) {
      console.error(err);
      toast.error('Failed to publish post.', { id: toastId });
    } finally {
      setIsPublishing(false);
    }
  };

  const filteredPosts = useMemo(() => {
    if (!searchQuery) return posts;
    const lower = searchQuery.toLowerCase();
    return posts.filter(p => 
      p.title?.toLowerCase().includes(lower) || 
      p.content?.toLowerCase().includes(lower) ||
      p.author?.displayName?.toLowerCase().includes(lower)
    );
  }, [posts, searchQuery]);

  return (
    <PageTransition>
      <div className="flex flex-col lg:flex-row gap-6 w-full">
        {/* Main Feed */}
        <div className="flex-1 flex flex-col gap-6 max-w-2xl xl:max-w-3xl">
          {user && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm group hover:border-indigo-200 transition-colors">
              <div className="flex gap-3 mb-3">
                <img src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} className="w-10 h-10 rounded-full bg-slate-200 object-cover" alt="" />
                <div className="flex-1 flex flex-col gap-2">
                  <input 
                    type="text"
                    placeholder="Post Title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 transition"
                  />
                  <textarea
                    placeholder="Share an update or thought..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 transition"
                  />
                </div>
              </div>
              <div className="flex justify-end items-center mt-2">
                <Button disabled={isPublishing || !title || !content} onClick={handlePost}>
                  {isPublishing ? 'Publishing...' : 'Publish Post'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-slate-800">Your Feed</h2>
            <div className="relative w-full max-w-xs hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" placeholder="Search posts..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition"
              />
            </div>
          </div>
          
          <div className="relative w-full sm:hidden mb-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" placeholder="Search posts..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition"
            />
          </div>

          {loading ? (
            <div className="animate-pulse space-y-4">
              {[1,2,3].map(i => <div key={i} className="h-48 bg-slate-200 rounded-xl" />)}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <AnimatePresence>
                {filteredPosts.map(post => (
                  <motion.div 
                    key={post.id}
                    layoutId={post.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden group/post hover:border-indigo-200 transition-colors"
                  >
                    <div className="p-4 flex gap-3">
                      <Link to={`/profile/${post.authorId}`} className="shrink-0 relative z-10 w-10 h-10">
                        <img 
                          src={post.author?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorId}`} 
                          alt="" className="w-10 h-10 rounded-full border border-slate-100 object-cover bg-white"
                        />
                      </Link>
                      <div className="flex-1 w-full min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <Link to={`/profile/${post.authorId}`} className="font-bold text-slate-800 hover:text-indigo-600 transition truncate">
                            {post.author?.displayName || 'Unknown User'}
                          </Link>
                          <span className="text-[10px] text-slate-400 shrink-0">• {formatDistanceToNow(post.createdAt)} ago</span>
                          {post.status === 'flagged' && (
                            <span className="inline-flex items-center text-[10px] uppercase tracking-tighter text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">
                              <AlertTriangle className="w-3 h-3 mr-1" /> Pending Review
                            </span>
                          )}
                        </div>
                        
                        <Link to={`/post/${post.id}`} className="block">
                          <h3 className="text-lg font-bold text-slate-800 mb-1 group-hover/post:text-indigo-600 transition break-words">{post.title}</h3>
                          <p className="text-sm text-slate-600 leading-relaxed mb-3 line-clamp-3 break-words">{post.content}</p>
                        </Link>
                        
                        <div className="flex gap-6 pt-3 border-t border-slate-50 text-slate-500">
                          <button className="text-xs flex items-center gap-1.5 cursor-pointer hover:text-rose-600 transition font-medium group/btn active:scale-90">
                            <Heart className="w-4 h-4 group-hover/btn:fill-rose-100" /> 
                            <span>Like</span>
                          </button>
                          <Link to={`/post/${post.id}`} className="text-xs flex items-center gap-1.5 cursor-pointer hover:text-indigo-600 transition font-medium group/btn active:scale-90">
                            <MessageSquare className="w-4 h-4 group-hover/btn:fill-indigo-100" />
                            <span>Discuss</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {filteredPosts.length === 0 && user && (
                <div className="text-center py-16 text-slate-500 bg-white border border-slate-200 rounded-xl border-dashed">
                  <p className="font-medium text-slate-700">No posts found.</p>
                  <p className="text-sm mt-1">Be the first to share your thoughts!</p>
                </div>
              )}
              {!user && (
                 <div className="text-center py-16 text-slate-500 bg-white border border-slate-200 rounded-xl">
                   <p className="font-medium text-slate-700">Explore insights and stories</p>
                   <p className="text-sm mt-1">Sign in to read and publish posts.</p>
                 </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop Sidebar */}
        <aside className="w-72 hidden lg:flex flex-col gap-4 shrink-0">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase text-slate-400 mb-4 tracking-wider flex items-center">
              <TrendingUp className="w-4 h-4 mr-2" /> Trending Topics
            </h4>
            <div className="space-y-3">
              <div className="flex flex-col cursor-pointer hover:opacity-80 transition active:scale-95">
                <span className="text-[11px] font-bold text-indigo-600">#DesignSystems</span>
                <span className="text-sm font-bold text-slate-800">1.2k updates</span>
              </div>
              <div className="flex flex-col pt-3 border-t border-slate-50 cursor-pointer hover:opacity-80 transition active:scale-95">
                <span className="text-[11px] font-bold text-emerald-600">#WebDev</span>
                <span className="text-sm font-bold text-slate-800">894 updates</span>
              </div>
              <div className="flex flex-col pt-3 border-t border-slate-50 cursor-pointer hover:opacity-80 transition active:scale-95">
                <span className="text-[11px] font-bold text-rose-600">#Startups</span>
                <span className="text-sm font-bold text-slate-800">453 updates</span>
              </div>
            </div>
          </div>
          
          <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2 text-[10px] text-slate-400 px-2 uppercase font-bold tracking-widest">
            <a href="#" className="hover:text-indigo-600 transition">Privacy</a>
            <span>•</span>
            <a href="#" className="hover:text-indigo-600 transition">Terms</a>
            <span>•</span>
            <a href="#" className="hover:text-indigo-600 transition">Policies</a>
            <p className="mt-2 w-full">© 2026 SocialBlog Network</p>
          </div>
        </aside>
      </div>
    </PageTransition>
  );
}
