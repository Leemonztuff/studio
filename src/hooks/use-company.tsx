

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc, query, where, updateDoc, Timestamp, limit, onSnapshot, deleteField } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { useAuth, User } from './use-auth';

// Simple interface for company data
export interface Company {
    id: string;
    name: string;
    taxId?: string;
    address?: string;
    phone?: string;
    email?: string;
    iibb?: string; // Ingresos Brutos
    activityStartDate?: string;
}

export interface SignUpData {
    name: string;
    email: string;
    password: string;
    companyName: string;
}


export interface Subscription {
    status: 'active' | 'trialing' | 'past_due' | 'canceled';
    productId: string;
    priceId: string;
    current_period_end: Timestamp;
}

export type CompanyUpdateInput = Omit<Company, 'id'>;

export type UserRole = "admin" | "salesperson" | "operator" | "accountant";

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    activeRole: UserRole | null;
    isAdmin: boolean;
    subscription: Subscription | null;
    needsCompanySetup: boolean;
    setActiveCompany: (companyId: string) => void;
    createCompanyForUser: (companyName: string) => Promise<{error: any}>;
    setupUserAndCompany: (signUpData: SignUpData) => Promise<{error?: any}>;
    resetCompanyData: () => Promise<{error: any}>;
    inviteMember: (email: string, role: string) => Promise<{error?: any}>;
    updateCompanyInfo: (data: CompanyUpdateInput) => Promise<{error?: any}>;
    updateMemberRole: (memberId: string, newRole: UserRole) => Promise<{error?: any}>;
    removeMember: (memberId: string) => Promise<{error?: any}>;
    loading: boolean;
    createStripeCustomer: () => Promise<string | null>;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export const CompanyProvider = ({ children }: { children: ReactNode }) => {
    const { user, signUpWithEmail } = useAuth();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [companyRoles, setCompanyRoles] = useState<Record<string, UserRole>>({});
    const [activeCompany, setActiveCompanyState] = useState<Company | null>(null);
    const [activeRole, setActiveRole] = useState<UserRole | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [needsCompanySetup, setNeedsCompanySetup] = useState(false);
    const [loading, setLoading] = useState(true);
    
    const isAdmin = activeRole === 'admin';

    useEffect(() => {
        if (!user) {
            setCompanies([]);
            setActiveCompanyState(null);
            setActiveRole(null);
            setCompanyRoles({});
            setSubscription(null);
            setNeedsCompanySetup(false);
            setLoading(false);
            localStorage.removeItem('activeCompanyId');
            return;
        }

        setLoading(true);
        // Corrected Flow: Get roles directly from the user object provided by useAuth
        const userCompanies = (user as any).companies as Record<string, UserRole> || {};
        setCompanyRoles(userCompanies);
        
        const companyIds = Object.keys(userCompanies);

        if (companyIds.length === 0) {
             setNeedsCompanySetup(true);
             setCompanies([]);
             setActiveCompanyState(null);
             setLoading(false);
             return;
        }
        
        setNeedsCompanySetup(false);
        
        const unsubscribes = companyIds.map(id => {
            const companyInfoRef = doc(db, `companies/${id}/info`, 'data');
            return onSnapshot(companyInfoRef, (snap) => {
                if (snap.exists()) {
                    const companyData = { id, ...snap.data() } as Company;
                    setCompanies(prev => {
                        const existing = prev.find(c => c.id === id);
                        if (existing) {
                            return prev.map(c => c.id === id ? companyData : c);
                        }
                        return [...prev, companyData];
                    });
                }
                 setLoading(false);
            }, (error) => {
                 console.error(`Error fetching company ${id}:`, error);
                 setLoading(false);
            });
        });

        return () => unsubscribes.forEach(unsub => unsub());
    }, [user]);

    useEffect(() => {
        if (loading) return;

        if (companies.length === 0) {
            if (user && Object.keys(companyRoles).length === 0) {
                setNeedsCompanySetup(true);
            }
            setActiveCompanyState(null);
            setActiveRole(null);
            setSubscription(null);
            return;
        }

        const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
        let companyToSelect = companies.find(c => c.id === lastActiveCompanyId);
        if (!companyToSelect) {
            companyToSelect = companies[0];
        }
        
        setActiveCompanyState(companyToSelect);
        setActiveRole(companyRoles[companyToSelect.id] || null);
        if (companyToSelect.id) {
            localStorage.setItem('activeCompanyId', companyToSelect.id);
        } else {
            localStorage.removeItem('activeCompanyId');
        }

    }, [companies, loading, user, companyRoles]);


    useEffect(() => {
        if (!user || !activeCompany) {
            setSubscription(null);
            return;
        }

        const subscriptionsRef = collection(db, `customers/${user.uid}/subscriptions`);
        const q = query(subscriptionsRef, where('status', 'in', ['trialing', 'active']), limit(1));
        
        const unsubscribe = onSnapshot(q, (subscriptionSnap) => {
            if (!subscriptionSnap.empty) {
                const subData = subscriptionSnap.docs[0].data();
                 setSubscription({
                    status: subData.status,
                    productId: subData.product.id,
                    priceId: subData.price.id,
                    current_period_end: subData.current_period_end,
                });
            } else {
                setSubscription(null);
            }
        }, (error) => {
            console.error("Error fetching subscription:", error);
            setSubscription(null);
        });

        return () => unsubscribe();
    }, [user, activeCompany]);

    const setActiveCompany = useCallback((companyId: string) => {
        const newActiveCompany = companies.find(c => c.id === companyId);
        if (newActiveCompany) {
            setActiveCompanyState(newActiveCompany);
            setActiveRole(companyRoles[newActiveCompany.id] || null);
            localStorage.setItem('activeCompanyId', companyId);
            window.location.reload();
        }
    }, [companies, companyRoles]);

    const createCompanyForUser = useCallback(async (companyName: string) => {
        if (!user) return { error: "User not authenticated" };

        try {
            await runTransaction(db, async (transaction) => {
                const userRef = doc(db, 'users', user.uid);
                
                const companiesCollectionRef = collection(db, 'companies');
                const newCompanyRef = doc(companiesCollectionRef);
                const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, user.uid);

                transaction.set(companyInfoRef, {
                    name: companyName,
                    ownerUid: user.uid,
                    createdAt: serverTimestamp(),
                });

                transaction.set(memberRef, {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName,
                    photoURL: user.photoURL,
                    role: 'admin',
                });
                
                 transaction.update(userRef, {
                    [`companies.${newCompanyRef.id}`]: 'admin',
                });
            });

            return { error: null };
        } catch (error: any) {
            console.error("Error creating company for existing user:", error);
            return { error };
        }
    }, [user]);

    const setupUserAndCompany = useCallback(async (signUpData: SignUpData) => {
        try {
            // This transaction is complex because it involves auth and external services.
            // We create the user first, and if that succeeds, we create the company.
            const { user, error } = await signUpWithEmail(signUpData.name, signUpData.email, signUpData.password);
            
            if (error || !user) {
                throw error || new Error("User creation failed.");
            }

            // After user is created, check for invitations or create a new company
             await runTransaction(db, async (transaction) => {
                const invitationsRef = collection(db, 'invitations');
                const invQuery = query(invitationsRef, where("email", "==", signUpData.email), where("status", "==", "pending"), limit(1));
                const invQuerySnapshot = await getDocs(invQuery);
                const userRef = doc(db, 'users', user.uid);

                if (!invQuerySnapshot.empty) {
                    const invitationDoc = invQuerySnapshot.docs[0];
                    const { companyId, role } = invitationDoc.data();
                    
                    const memberRef = doc(db, `companies/${companyId}/members`, user.uid);
                    transaction.set(memberRef, {
                        uid: user.uid, email: user.email, displayName: user.displayName, photoURL: user.photoURL, role: role,
                    });
                    transaction.update(userRef, { [`companies.${companyId}`]: role });
                    transaction.update(invitationDoc.ref, { status: 'accepted', acceptedAt: serverTimestamp(), acceptedByUid: user.uid });
                } else {
                    const newCompanyRef = doc(collection(db, 'companies'));
                    const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                    const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, user.uid);

                    transaction.set(companyInfoRef, { name: signUpData.companyName, ownerUid: user.uid, createdAt: serverTimestamp() });
                    transaction.set(memberRef, { uid: user.uid, email: user.email, displayName: user.displayName, photoURL: user.photoURL, role: 'admin' });
                    transaction.update(userRef, { [`companies.${newCompanyRef.id}`]: 'admin' });
                }
            });

            return { };
        } catch(error: any) {
            console.error("Error during user and company setup:", error);
            return { error };
        }
    }, [signUpWithEmail]);

    const resetCompanyData = useCallback(async () => {
        if (!activeCompany) return { error: "No active company selected" };

        const collectionsToDelete = [
            'clients', 'products', 'supplies', 'suppliers', 'carriers', 'covenants', 
            'pricelists', 'warehouses', 'orders', 'proforma_invoices', 
            'delivery_notes', 'invoices', 'receipts', 'purchases', 'expenses', 
            'cash_flow_entries', 'treasury_accounts', 'work_orders', 
            'production_batches', 'inventory_adjustments', 'notifications'
        ];

        try {
            for (const collectionName of collectionsToDelete) {
                const collectionRef = collection(db, `companies/${activeCompany.id}/${collectionName}`);
                const snapshot = await getDocs(collectionRef);
                const batch = writeBatch(db);
                snapshot.docs.forEach(doc => {
                    batch.delete(doc.ref);
                });
                await batch.commit();
            }
             window.location.reload();
            return { error: null };
        } catch (error: any) {
             console.error("Error resetting company data:", error);
            return { error };
        }

    }, [activeCompany]);

    const inviteMember = useCallback(async (email: string, role: string) => {
        if (!activeCompany || !user) {
            return { error: 'No active company or user session.' };
        }
        try {
            const invitationsRef = collection(db, `invitations`);
            await addDoc(invitationsRef, {
                companyId: activeCompany.id,
                companyName: activeCompany.name,
                email,
                role,
                status: 'pending',
                invitedBy: user.uid,
                createdAt: serverTimestamp(),
            });
            return {};
        } catch (error: any) {
            console.error("Error sending invitation:", error);
            return { error };
        }
    }, [activeCompany, user]);

    const updateCompanyInfo = useCallback(async (data: CompanyUpdateInput) => {
        if (!activeCompany) return { error: "No active company selected" };
        try {
            const companyInfoRef = doc(db, `companies/${activeCompany.id}/info`, 'data');
            await updateDoc(companyInfoRef, data);
            
            const updatedCompany = { ...activeCompany, ...data };
            setActiveCompanyState(updatedCompany);
            setCompanies(prev => prev.map(c => c.id === activeCompany.id ? updatedCompany : c));
            
            return { error: null };
        } catch (error: any) {
            console.error("Error updating company info:", error);
            return { error };
        }
    }, [activeCompany]);

    const updateMemberRole = useCallback(async (memberId: string, newRole: UserRole) => {
        if (!activeCompany || !isAdmin) return { error: "Permission denied." };
        try {
            await runTransaction(db, async (transaction) => {
                const memberRef = doc(db, `companies/${activeCompany.id}/members`, memberId);
                const userRef = doc(db, 'users', memberId);

                transaction.update(memberRef, { role: newRole });
                transaction.update(userRef, { [`companies.${activeCompany.id}`]: newRole });
            });
            return { error: null };
        } catch (error: any) {
            console.error("Error updating member role:", error);
            return { error };
        }
    }, [activeCompany, isAdmin]);

    const removeMember = useCallback(async (memberId: string) => {
        if (!activeCompany || !isAdmin) return { error: "Permission denied." };
        if (user?.uid === memberId) return { error: "You cannot remove yourself." };
        try {
            await runTransaction(db, async (transaction) => {
                const memberRef = doc(db, `companies/${activeCompany.id}/members`, memberId);
                const userRef = doc(db, 'users', memberId);

                transaction.delete(memberRef);
                transaction.update(userRef, { [`companies.${activeCompany.id}`]: deleteField() });
            });
            return { error: null };
        } catch (error: any) {
            console.error("Error removing member:", error);
            return { error };
        }
    }, [activeCompany, isAdmin, user?.uid]);
    
     const createStripeCustomer = useCallback(async (): Promise<string | null> => {
        if (!user || user.stripeId) return user?.stripeId || null;
        
        try {
            const idToken = await user.getIdToken();
            const response = await fetch('/api/create-stripe-customer', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${idToken}`
                }
            });
            const { customerId } = await response.json();

            if (!customerId) throw new Error("Failed to create Stripe customer ID.");
            
            const userRef = doc(db, 'users', user.uid);
            await updateDoc(userRef, { stripeId: customerId });
            
            // This is a client-side update for the current session user object
            // This does not re-trigger the auth state listener but makes the new stripeId available immediately.
            auth.currentUser?.getIdToken(true); // Force refresh token to get new claims if any
            
            return customerId;
        } catch (error: any) {
            console.error("Error creating Stripe customer:", error);
            return null;
        }
    }, [user]);


    return (
        <CompanyContext.Provider value={{ companies, activeCompany, activeRole, isAdmin, subscription, needsCompanySetup, setActiveCompany, createCompanyForUser, setupUserAndCompany, resetCompanyData, inviteMember, updateCompanyInfo, updateMemberRole, removeMember, loading, createStripeCustomer }}>
            {children}
        </CompanyContext.Provider>
    );
};

export const useCompany = () => {
    const context = useContext(CompanyContext);
    if (context === undefined) {
        throw new Error('useCompany must be used within a CompanyProvider');
    }
    return context;
};

    

    