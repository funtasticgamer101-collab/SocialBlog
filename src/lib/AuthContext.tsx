import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User as FirebaseUser, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import toast from 'react-hot-toast';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  headerURL?: string;
  bio?: string;
  lastIp?: string;
  createdAt: number;
  updatedAt: number;
}

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;

    const checkIpAndBans = async (uid: string) => {
      let ip = '';
      try {
        const res = await fetch('https://api.ipify.org?format=json');
        const data = await res.json();
        ip = data.ip;
      } catch (e) {}

      if (ip) {
        try {
          const bannedIpSnap = await getDoc(doc(db, 'banned_ips', ip));
          if (bannedIpSnap.exists()) {
            return { ip, banned: true, reason: 'IP' };
          }
        } catch(e) {}
      }
      
      try {
        const bannedUserSnap = await getDoc(doc(db, 'banned_users', uid));
        if (bannedUserSnap.exists()) {
          return { ip, banned: true, reason: 'Account' };
        }
      } catch(e) {}

      return { ip, banned: false, reason: null };
    };

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const { ip, banned, reason } = await checkIpAndBans(currentUser.uid);
        
        if (banned) {
          toast.error(`Your ${reason === 'IP' ? 'IP address' : 'account'} has been banned.`);
          auth.signOut();
          setUser(null);
          setProfile(null);
          setIsAdmin(false);
          setLoading(false);
          return;
        }

        setUser(currentUser);
        
        const userRef = doc(db, 'users', currentUser.uid);
        
        if (unsubProfile) unsubProfile();
        unsubProfile = onSnapshot(userRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            if (ip && data.lastIp !== ip) {
              setDoc(userRef, { lastIp: ip }, { merge: true }).catch(console.error);
            }
            setProfile(data);
          } else {
            const now = Date.now();
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              email: currentUser.email || '',
              displayName: currentUser.displayName || '',
              photoURL: currentUser.photoURL || '',
              headerURL: '',
              bio: '',
              createdAt: now,
              updatedAt: now,
              lastIp: ip || '',
            };
            try {
              await setDoc(userRef, newProfile);
            } catch (err) {
              console.error("Failed to create user profile:", err);
            }
          }
        }, (err) => {
          console.error("Profile snapshot error:", err);
          if (err.message.includes('Missing or insufficient permissions')) {
            // They got banned while active
            auth.signOut();
            toast.error("Your access has been revoked.");
          } else {
            setLoading(false);
          }
        });
        
        try {
          let adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
          if (!adminDoc.exists() && currentUser.email?.toLowerCase() === 'funtasticgamer101@gmail.com') {
            await setDoc(doc(db, 'admins', currentUser.uid), { email: currentUser.email });
            adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
          }
          setIsAdmin(adminDoc.exists());
        } catch (err) {
          setIsAdmin(false);
        }
        
        setLoading(false);
      } else {
        setUser(null);
        if (unsubProfile) unsubProfile();
        setProfile(null);
        setIsAdmin(false);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = async () => {
    try {
      if (window.self !== window.top) {
        toast('If sign-in popup closes instantly, please click "Open in new tab" at the top right of the preview window.', { duration: 6000, icon: '💡' });
      }
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        toast.success("Signed in successfully!");
      }
    } catch (error: any) {
      console.error("Sign-in failed:", error);
      toast.error(error.message || "Sign in failed. Ensure popups are allowed.");
    }
  };

  const signOut = async () => {
    await auth.signOut();
  };

  const updateProfileObj = async (data: Partial<UserProfile>) => {
    if (!user || !profile) return;
    const userRef = doc(db, 'users', user.uid);
    try {
      await setDoc(userRef, { ...profile, ...data, updatedAt: Date.now() });
    } catch (err) {
      console.error("Failed to update profile", err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, isAdmin, loading, signInWithGoogle, signOut, updateProfile: updateProfileObj }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
