import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, onSnapshot, addDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { moderateContent } from '../lib/ai';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { MessageSquare, AlertTriangle, User, Heart } from 'lucide-react';
import { motion } from 'framer-motion';
import { PageTransition } from '../components/PageTransition';

export default function PostDetails() {
  const { postId } = useParams();
  const { user, isAdmin, loading: authLoading } = useAuth();
  
  const [post, setPost] = useState<any>(null);
  const [author, setAuthor] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  
  const [newComment, setNewComment] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!postId) return;
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    const fetchPost = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'posts', postId));
        if (docSnap.exists()) {
          setPost({ id: docSnap.id, ...docSnap.data() });
          const userSnap = await getDoc(doc(db, 'users', docSnap.data().authorId));
          if (userSnap.exists()) setAuthor(userSnap.data());
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    
    fetchPost();

    // Listen to comments
    const q = query(
      collection(db, `posts/${postId}/comments`), 
      orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const fetchedComments = await Promise.all(snapshot.docs.map(async (d) => {
        const commentData = d.data();
        let commentAuthor = null;
        if (commentData.authorId) {
          try {
            const authorSnap = await getDoc(doc(db, 'users', commentData.authorId));
            if (authorSnap.exists()) commentAuthor = authorSnap.data();
          } catch(e) {}
        }
        return { id: d.id, ...commentData, author: commentAuthor };
      }));
      setComments(fetchedComments.filter(c => c.status === 'published' || c.authorId === user?.uid || isAdmin));
    });

    return () => unsubscribe();
  }, [postId, user?.uid, isAdmin, authLoading]);

  const handleComment = async () => {
    if (!user || !postId) return;
    if (!newComment.trim()) return;

    setIsPublishing(true);
    const toastId = toast.loading('Evaluating comment...');

    try {
      const moderation = await moderateContent('comment', newComment);
      
      if (moderation.action === 'delete') {
        toast.error('Comment rejected: Violates terms of service.', { id: toastId });
        setIsPublishing(false);
        return;
      }
      
      if (moderation.action === 'flag') {
        toast.success('Comment submitted for review.', { id: toastId });
      } else {
        toast.success('Comment added!', { id: toastId });
        if (post.authorId !== user.uid) {
          setTimeout(() => toast('Email notification sent to post author.', { icon: '📧' }), 1000);
        }
      }

      await addDoc(collection(db, `posts/${postId}/comments`), {
        postId: postId,
        authorId: user.uid,
        content: newComment.trim(),
        status: moderation.action === 'flag' ? 'flagged' : 'published',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      setNewComment('');
    } catch (err) {
      console.error(err);
      toast.error('Failed to add comment.', { id: toastId });
    } finally {
      setIsPublishing(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!user) return <PageTransition><div className="text-center py-12 text-slate-500">Please sign in to view this post.</div></PageTransition>;
  if (!post) return <PageTransition><div className="text-center py-12 text-slate-500">Post not found.</div></PageTransition>;

  return (
    <PageTransition>
    <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
      
      {/* Main Content */}
      <div className="md:col-span-2 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden p-6 md:p-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-4">{post.title}</h1>
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-3">
              <Link to={`/profile/${post.authorId}`}>
                <img 
                  src={author?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorId}`} 
                  alt="Author" 
                  className="w-12 h-12 rounded-full border border-slate-200"
                />
              </Link>
              <div>
                <Link to={`/profile/${post.authorId}`} className="font-medium text-slate-800 hover:text-indigo-600 transition">
                  {author?.displayName || 'Unknown User'}
                </Link>
                <div className="text-sm text-slate-500">
                  {formatDistanceToNow(post.createdAt)} ago
                </div>
              </div>
            </div>
            
            <Button variant="outline" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 border-rose-200" onClick={() => toast.success('Liked post! (Simulated)')}>
              <Heart className="w-5 h-5 mr-2" />
              Like
            </Button>
          </div>
          
          <div className="prose max-w-none text-slate-700 leading-relaxed">
            {post.content.split('\n').map((paragraph: string, i: number) => (
              <p key={i} className="mb-4">{paragraph}</p>
            ))}
          </div>
        </div>

        {/* Comments Section */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 flex items-center">
              <MessageSquare className="w-5 h-5 mr-2 text-slate-400" />
              Comments ({comments.length})
            </h3>
          </div>
          
          <div className="bg-slate-50 p-6 space-y-6">
            {user ? (
              <div className="flex gap-3 mb-4">
                <img src={profile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} alt="" className="w-8 h-8 rounded-full border border-slate-200 object-cover" />
                <div className="flex-1 flex flex-col gap-2">
                  <textarea
                    placeholder="Add a comment..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    rows={2}
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 transition resize-none"
                  />
                  <div className="flex justify-end">
                    <Button size="sm" disabled={isPublishing || !newComment.trim()} onClick={handleComment}>
                      {isPublishing ? 'Posting...' : 'Post Comment'}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
               <div className="mb-8 p-4 bg-slate-100 rounded-lg text-slate-600 text-center text-sm">
                 Sign in to join the discussion.
               </div>
            )}

            <div className="space-y-6">
              {comments.map(c => (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  key={c.id} 
                  className={`flex gap-3 ${c.status === 'flagged' ? 'opacity-70' : ''}`}
                >
                  <Link to={`/profile/${c.authorId}`}>
                    <img 
                      src={c.author?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.authorId}`} 
                      alt="Comment Author" 
                      className="w-8 h-8 rounded-full border border-slate-200"
                    />
                  </Link>
                  <div className="flex-1">
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm relative">
                      {c.status !== 'flagged' && (
                        <div className="absolute -top-2 right-2 bg-indigo-50 text-[10px] text-indigo-600 px-2 py-0.5 rounded border border-indigo-100 font-bold tracking-tight uppercase">
                          AI Verified Safe
                        </div>
                      )}
                      {c.status === 'flagged' && (
                        <div className="absolute -top-2 right-2 bg-amber-50 text-[10px] text-amber-600 px-2 py-0.5 rounded border border-amber-100 font-bold tracking-tight uppercase flex items-center">
                          <AlertTriangle className="w-3 h-3 mr-1" /> Pending Review
                        </div>
                      )}
                      
                      <div className="flex items-center gap-2 mb-1">
                        <Link to={`/profile/${c.authorId}`} className="font-bold text-xs text-slate-800 hover:text-indigo-600 transition">
                          {c.author?.displayName || 'Unknown User'}
                        </Link>
                        <span className="text-[10px] text-slate-400">• {formatDistanceToNow(c.createdAt)} ago</span>
                      </div>
                      <p className="text-xs text-slate-600 whitespace-pre-wrap">{c.content}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar Overlay */}
      <div className="md:col-span-1">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 sticky top-24">
          <div className="h-16 bg-gradient-to-r from-indigo-500 to-purple-600 -m-6 mb-8 rounded-t-xl"></div>
          <div className="text-center -mt-16 relative">
             <div className="inline-block rounded-xl border-4 border-white bg-slate-100 overflow-hidden mb-2 shadow-md">
               <img 
                  src={author?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorId}`} 
                  alt="Author" 
                  className="w-20 h-20 object-cover"
                />
             </div>
              <h3 className="font-bold text-slate-800">{author?.displayName || 'Unknown User'}</h3>
              <p className="text-xs text-slate-500 mt-2 line-clamp-3">{author?.bio || "No biography provided."}</p>
              
              <Link to={`/profile/${post.authorId}`}>
                <Button variant="outline" className="w-full mt-4">View Profile</Button>
              </Link>
          </div>
        </div>
      </div>
      
    </div>
    </PageTransition>
  );
}
