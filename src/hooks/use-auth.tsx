

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { 
    onAuthStateChanged, 
    User as FirebaseUser,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    signOut
} from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { useRouter, usePathname } from 'next/navigation';
import { Briefcase } from 'lucide-react';
import { enableIndexedDbPersistence, doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';

export interface User extends FirebaseUser {
  stripeId?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: any }>;
  signUpWithEmail: (name: string, email: string, pass: string) => Promise<{ user: User | null; error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  
  useEffect(() => {
    // Enable offline persistence for Firestore. This should only be done once.
    try {
        enableIndexedDbPersistence(db)
          .catch((err) => {
            if (err.code == 'failed-precondition') {
              // Multiple tabs open, persistence can only be enabled in one tab at a time.
            } else if (err.code == 'unimplemented') {
              // The current browser does not support all of the features required to enable persistence
            }
          });
    } catch (error) {
        console.log(error);
    }
  }, []);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        if (firebaseUser) {
            getDoc(doc(db, 'users', firebaseUser.uid)).then(userDoc => {
                if (userDoc.exists()) {
                    setUser({ ...firebaseUser, ...userDoc.data() } as User);
                } else {
                    setUser(firebaseUser as User);
                }
                 setLoading(false);
            })
        } else {
            setUser(null);
            setLoading(false);
        }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/';
    const isPrintPage = pathname.startsWith('/print');
    const isPublicInventoryPage = pathname.startsWith('/inventory/');
    const isPublicPortalPage = pathname.startsWith('/portal/');


    if (!user && !isAuthPage && !isPrintPage && !isPublicInventoryPage && !isPublicPortalPage) {
      router.push('/login');
    }
    
    if (user && isAuthPage) {
      router.push('/dashboard');
    }
  }, [user, loading, router, pathname]);

  const signUpWithEmail = useCallback(async (name: string, email: string, pass: string) => {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
        const firebaseUser = userCredential.user;
        
        await updateProfile(firebaseUser, { displayName: name });
        
        const userRef = doc(db, 'users', firebaseUser.uid);
        await setDoc(userRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: name,
            photoURL: firebaseUser.photoURL,
            createdAt: serverTimestamp(),
            companies: {},
            stripeId: null, // Stripe ID is not created on sign up
        });

        const updatedUser = { ...firebaseUser, displayName: name, stripeId: undefined } as User;
        
        setUser(updatedUser);
        return { user: updatedUser, error: null };
    } catch (error) {
        console.error("Error signing up:", error);
        return { user: null, error };
    }
  }, []);


  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    try {
        await signInWithEmailAndPassword(auth, email, pass);
        return { error: null };
    } catch (error) {
        console.error("Error signing in:", error);
        return { error };
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    localStorage.removeItem('activeCompanyId');
    router.push('/login');
  }, [router]);


  if (loading && !pathname.startsWith('/print') && !pathname.startsWith('/inventory')) {
     return (
        <div className="flex items-center justify-center h-screen bg-background">
            <div className="flex flex-col items-center space-y-4">
                <Briefcase className="h-12 w-12 text-primary animate-pulse" />
                <p className="text-muted-foreground">Cargando PymeWise...</p>
            </div>
        </div>
     );
  }

  return (
    <AuthContext.Provider value={{ user, loading, signInWithEmail, signUpWithEmail, signOut: handleSignOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
