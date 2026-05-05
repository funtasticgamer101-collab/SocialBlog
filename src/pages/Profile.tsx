import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc, collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';
import { Edit2, Save } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';

export default function Profile() {
  const { userId } = useParams();
  const { user, profile, updateProfile, loading: authLoading } = useAuth();
  
  const [targetUser, setTargetUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  
  // Edit forms
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [headerURL, setHeaderURL] = useState('');

  const isOwnProfile = user?.uid === userId;

  useEffect(() => {
    if (!userId) return;
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'users', userId));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setTargetUser(data);
          setDisplayName(data.displayName || '');
          setBio(data.bio || '');
          setPhotoURL(data.photoURL || '');
          setHeaderURL(data.headerURL || '');
        }

        const q = query(
          collection(db, 'posts'),
          where('authorId', '==', userId),
          where('status', '==', 'published') // only fetch published ones for profile view
        );
        const postSnaps = await getDocs(q);
        // Note: Firestore requires an index for orderBy combined with where.
        // I will sort client-side to prevent index exceptions in this prototype.
        const fetched = postSnaps.docs.map(d => ({ id: d.id, ...d.data() }));
        fetched.sort((a: any, b: any) => b.createdAt - a.createdAt);
        setPosts(fetched);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    
    fetchProfile();
  }, [userId, user?.uid, authLoading]);

  const handleSave = async () => {
    if (!isOwnProfile) return;
    const toastId = toast.loading('Saving profile...');
    try {
      await updateProfile({
        displayName,
        bio,
        photoURL,
        headerURL
      });
      setTargetUser({ ...targetUser, displayName, bio, photoURL, headerURL });
      setIsEditing(false);
      toast.success('Profile updated!', { id: toastId });
    } catch (e) {
      toast.error('Failed to update profile.', { id: toastId });
    }
  };

  if (loading) return <div>Loading Profile...</div>;
  if (!user) return <PageTransition><div className="text-center py-12 text-slate-500">Please sign in to view this profile.</div></PageTransition>;
  if (!targetUser) return <PageTransition><div className="text-center py-12 text-slate-500">User not found.</div></PageTransition>;

  return (
    <PageTransition>
    <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-6">
      
      <div className="w-full md:w-80 shrink-0 flex flex-col gap-4">
        {/* Profile Card */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div 
            className="h-24 bg-gradient-to-r from-indigo-500 to-purple-600 bg-cover bg-center"
            style={{ backgroundImage: targetUser.headerURL ? `url(${targetUser.headerURL})` : undefined }}
          />
          <div className="px-6 pb-6 -mt-10 flex flex-col items-center flex-1">
            <div className="w-20 h-20 rounded-xl border-4 border-white bg-slate-100 overflow-hidden mb-3 shadow-md">
              <img 
                src={targetUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`} 
                alt="Profile" 
                className="w-full h-full object-cover"
              />
            </div>
            
            <h1 className="font-bold text-xl text-slate-800 text-center">{targetUser.displayName || 'Unknown User'}</h1>
            <p className="text-xs text-slate-500 mb-4 mt-1">Joined {formatDistanceToNow(targetUser.createdAt)} ago</p>
            
            <div className="text-sm text-slate-600 text-center mb-6 whitespace-pre-wrap">
              {targetUser.bio || 'Product Strategist @ SocialBlog'}
            </div>
            
            {isOwnProfile && (
              <Button onClick={() => setIsEditing(!isEditing)} variant="outline" className="w-full font-bold text-xs" size="sm">
                {isEditing ? 'Cancel Edit' : 'Edit Profile'}
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-4 max-w-3xl">
        {isEditing && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-2">
            <h3 className="font-bold text-slate-800 mb-4">Edit Profile details</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Display Name</label>
                <input value={displayName} onChange={e => setDisplayName(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Bio</label>
                <textarea value={bio} onChange={e => setBio(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500" rows={3} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Profile Picture URL</label>
                <input value={photoURL} onChange={e => setPhotoURL(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Header Image URL</label>
                <input value={headerURL} onChange={e => setHeaderURL(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              <div className="pt-2">
                <Button onClick={handleSave} className="w-full">
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* User's Posts */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-2">Published Posts</h4>
        </div>
        
        <div className="space-y-4">
          {posts.map(post => (
            <div key={post.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex flex-col">
              <h3 className="text-lg font-bold text-slate-800 mb-1">
                <Link to={`/post/${post.id}`} className="hover:text-indigo-600 transition">{post.title}</Link>
              </h3>
              <p className="text-slate-600 text-sm line-clamp-2 mb-3">{post.content}</p>
              <div className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                {formatDistanceToNow(post.createdAt)} ago
              </div>
            </div>
          ))}
          {posts.length === 0 && (
            <div className="text-center py-12 text-slate-500 bg-white rounded-xl shadow-sm border border-slate-200">
              No posts published yet.
            </div>
          )}
        </div>

      </div>
    </div>
    </PageTransition>
  );
}
