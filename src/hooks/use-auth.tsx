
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
import { enableIndexedDbPersistence, runTransaction, doc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';

export interface User extends FirebaseUser {
  // We will add custom claims here later, e.g., roles.
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: any }>;
  signUpWithEmail: (name: string, email: string, pass: string, companyName: string) => Promise<{ error: any }>;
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
      setUser(firebaseUser as User);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/';
    const isPrintPage = pathname.startsWith('/print');
    
    if (!user && !isAuthPage && !isPrintPage) {
      router.push('/login');
    }
    
    if (user && isAuthPage) {
      router.push('/dashboard');
    }
  }, [user, loading, router, pathname]);

  const signUpWithEmail = useCallback(async (name: string, email: string, pass: string, companyName: string) => {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
        const firebaseUser = userCredential.user;
        
        await updateProfile(firebaseUser, { displayName: name });
        
        // Manually trigger company setup after user is created
        await runTransaction(db, async (transaction) => {
            const userRef = doc(db, 'users', firebaseUser.uid);
            const invitationsQuery = query(
                collection(db, "invitations"),
                where("email", "==", email),
                where("status", "==", "pending")
            );

            const invitationsSnapshot = await getDocs(invitationsQuery);
            
            if (!invitationsSnapshot.empty) {
                const invitationDoc = invitationsSnapshot.docs[0];
                const invitationData = invitationDoc.data();
                const { companyId, role } = invitationData;
                
                transaction.set(userRef, {
                    uid: firebaseUser.uid,
                    email: firebaseUser.email,
                    displayName: name,
                    photoURL: firebaseUser.photoURL,
                    createdAt: serverTimestamp(),
                    companies: { [companyId]: role },
                    stripeId: null,
                });

                transaction.update(invitationDoc.ref, { status: "accepted", acceptedAt: serverTimestamp(), acceptedByUid: firebaseUser.uid });

            } else {
                const newCompanyRef = doc(collection(db, 'companies'));
                const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');

                transaction.set(companyInfoRef, {
                    name: companyName,
                    ownerUid: firebaseUser.uid,
                    createdAt: serverTimestamp(),
                });

                transaction.set(userRef, {
                    uid: firebaseUser.uid,
                    email: firebaseUser.email,
                    displayName: name,
                    photoURL: firebaseUser.photoURL,
                    createdAt: serverTimestamp(),
                    companies: { [newCompanyRef.id]: 'admin' },
                    stripeId: null,
                });
            }
        });

        const updatedUser = { ...firebaseUser, displayName: name } as User;
        setUser(updatedUser); // Update local state
        return { error: null };
    } catch (error) {
        console.error("Error signing up:", error);
        return { error };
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


  if (loading && !pathname.startsWith('/print')) {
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
