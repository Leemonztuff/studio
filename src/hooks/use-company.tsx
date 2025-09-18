

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc, query, where, updateDoc, Timestamp, limit, onSnapshot, arrayUnion, deleteField } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { useAuth, User } from './use-auth';
import Stripe from 'stripe';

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
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

const stripe = new Stripe(process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY!);

export const CompanyProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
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
        const userRef = doc(db, 'users', user.uid);

        const unsubscribe = onSnapshot(userRef, async (userSnap) => {
            if (!userSnap.exists()) {
                console.warn("User document not found yet for UID:", user.uid);
                setLoading(false);
                return;
            }

            const userData = userSnap.data();
            const userCompanies = userData.companies as Record<string, UserRole> || {};
            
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
            
            const companyPromises = companyIds.map(id => getDoc(doc(db, `companies/${id}/info/data`)));
            const companySnaps = await Promise.all(companyPromises);
            
            const fetchedCompanies = companySnaps
                .map((snap, index) => snap.exists() ? ({ id: companyIds[index], ...snap.data() } as Company) : null)
                .filter(Boolean) as Company[];
            
            setCompanies(fetchedCompanies);
            setLoading(false);

        }, (error) => {
            console.error("Error fetching user companies:", error);
            setLoading(false);
        });

        return () => unsubscribe();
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
                
                const customer = await stripe.customers.create({
                    email: user.email!,
                    name: user.displayName || undefined,
                });
                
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
                    stripeId: customer.id,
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
            await runTransaction(db, async (transaction) => {
                 const userQuery = query(collection(db, 'users'), where("email", "==", signUpData.email), limit(1));
                 const existingUserSnap = await getDocs(userQuery);

                 if (!existingUserSnap.empty) {
                     throw new Error("El email ya está registrado.");
                 }

                const userCredential = await auth.createUserWithEmailAndPassword(signUpData.email, signUpData.password);
                const newUser = userCredential.user;
                await updateProfile(newUser, { displayName: signUpData.name });
                
                const customer = await stripe.customers.create({
                    email: newUser.email!,
                    name: signUpData.name,
                });

                const userRef = doc(db, 'users', newUser.uid);
                transaction.set(userRef, {
                    uid: newUser.uid,
                    email: newUser.email,
                    displayName: signUpData.name,
                    photoURL: newUser.photoURL,
                    createdAt: serverTimestamp(),
                    companies: {},
                    stripeId: customer.id,
                });

                const invitationsRef = collection(db, 'invitations');
                const invQuery = query(invitationsRef, where("email", "==", signUpData.email), where("status", "==", "pending"), limit(1));
                
                const invQuerySnapshot = await getDocs(invQuery);

                if (!invQuerySnapshot.empty) {
                    const invitationDoc = invQuerySnapshot.docs[0];
                    const invitationData = invitationDoc.data();
                    
                    const companyId = invitationData.companyId;
                    const role = invitationData.role;

                    const memberRef = doc(db, `companies/${companyId}/members`, newUser.uid);
                    transaction.set(memberRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: signUpData.name,
                        photoURL: newUser.photoURL,
                        role: role,
                    });

                    transaction.update(userRef, {
                        [`companies.${companyId}`]: role
                    });

                    transaction.update(invitationDoc.ref, {
                        status: 'accepted',
                        acceptedAt: serverTimestamp(),
                        acceptedByUid: newUser.uid,
                    });

                } else {
                    const newCompanyRef = doc(collection(db, 'companies'));
                    const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                    const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, newUser.uid);

                    transaction.set(companyInfoRef, {
                        name: signUpData.companyName,
                        ownerUid: newUser.uid,
                        createdAt: serverTimestamp(),
                    });

                    transaction.set(memberRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: signUpData.name,
                        photoURL: null,
                        role: 'admin',
                    });
                    
                    transaction.update(userRef, {
                        [`companies.${newCompanyRef.id}`]: 'admin'
                    });
                }
            });
             return {};
        } catch(error: any) {
            console.error("Error during user and company setup:", error);
            return { error };
        }
    }, []);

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


    return (
        <CompanyContext.Provider value={{ companies, activeCompany, activeRole, isAdmin, subscription, needsCompanySetup, setActiveCompany, createCompanyForUser, setupUserAndCompany, resetCompanyData, inviteMember, updateCompanyInfo, updateMemberRole, removeMember, loading }}>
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
