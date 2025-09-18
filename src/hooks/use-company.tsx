

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc, query, where, updateDoc, Timestamp, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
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

export interface Subscription {
    status: 'active' | 'trialing' | 'past_due' | 'canceled';
    productId: string;
    priceId: string;
    current_period_end: Timestamp;
}

export type CompanyUpdateInput = Omit<Company, 'id'>;

type UserRole = "admin" | "salesperson" | "operator" | "accountant";

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    activeRole: UserRole | null;
    subscription: Subscription | null;
    needsCompanySetup: boolean;
    setActiveCompany: (companyId: string) => void;
    createCompanyForUser: (companyName: string) => Promise<{error: any}>;
    setupUserAndCompany: (user: User, companyName: string) => Promise<{error?: any}>;
    resetCompanyData: () => Promise<{error: any}>;
    inviteMember: (email: string, role: string) => Promise<{error?: any}>;
    updateCompanyInfo: (data: CompanyUpdateInput) => Promise<{error?: any}>;
    loading: boolean;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export const CompanyProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [companyRoles, setCompanyRoles] = useState<Record<string, UserRole>>({});
    const [activeCompany, setActiveCompanyState] = useState<Company | null>(null);
    const [activeRole, setActiveRole] = useState<UserRole | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [needsCompanySetup, setNeedsCompanySetup] = useState(false);
    const [loading, setLoading] = useState(true);

    // Fetch user's companies and roles based on their user document
    useEffect(() => {
        if (!user) {
            setCompanies([]);
            setActiveCompanyState(null);
            setActiveRole(null);
            setCompanyRoles({});
            setSubscription(null);
            setNeedsCompanySetup(false);
            setLoading(false);
            return;
        }

        const fetchCompanies = async () => {
            setLoading(true);
            try {
                const userDocRef = doc(db, 'users', user.uid);
                const userDocSnap = await getDoc(userDocRef);

                if (!userDocSnap.exists() || !userDocSnap.data()?.companies) {
                    console.log("User document doesn't exist or has no companies. Prompting for setup.");
                    setNeedsCompanySetup(true);
                    setCompanies([]);
                    setActiveCompanyState(null);
                    setLoading(false);
                    return;
                }
                
                const fetchedCompanyRoles = userDocSnap.data().companies as Record<string, UserRole>;
                setCompanyRoles(fetchedCompanyRoles);
                const companyIds = Object.keys(fetchedCompanyRoles);

                if (companyIds.length === 0) {
                     console.log("User has no associated companies. Prompting for setup.");
                    setNeedsCompanySetup(true);
                    setCompanies([]);
                    setActiveCompanyState(null);
                    setLoading(false);
                    return;
                }

                setNeedsCompanySetup(false);
                const companyPromises = companyIds.map(async (id) => {
                    const companyInfoDocRef = doc(db, `companies/${id}/info`, 'data');
                    const companyInfoSnap = await getDoc(companyInfoDocRef);
                    return companyInfoSnap.exists() 
                        ? { id, ...companyInfoSnap.data() } as Company 
                        : null;
                });
                
                const fetchedCompanies = (await Promise.all(companyPromises)).filter(Boolean) as Company[];
                setCompanies(fetchedCompanies);

            } catch (error) {
                console.error("Error fetching user companies:", error);
                setCompanies([]);
                setNeedsCompanySetup(false);
            } finally {
                setLoading(false);
            }
        };

        fetchCompanies();
    }, [user]);

    // Set active company and role, and fetch subscription
    useEffect(() => {
        if (loading || needsCompanySetup) return; 

        const selectActiveCompany = () => {
            if (companies.length > 0) {
                const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
                const companyToSelect = companies.find(c => c.id === lastActiveCompanyId) || companies[0];
                
                if(companyToSelect && companyToSelect.id !== activeCompany?.id) {
                    setActiveCompanyState(companyToSelect);
                    setActiveRole(companyRoles[companyToSelect.id] || null);
                    localStorage.setItem('activeCompanyId', companyToSelect.id);
                } else if (companyToSelect && companyToSelect.id === activeCompany?.id) {
                    const currentRole = companyRoles[companyToSelect.id];
                    if (activeRole !== currentRole) {
                        setActiveRole(currentRole || null);
                    }
                }
            } else if (!loading && user) {
                setNeedsCompanySetup(true);
            } else {
                setActiveCompanyState(null);
                setActiveRole(null);
            }
        };
        
        selectActiveCompany();

        // Fetch subscription for the active company
        const fetchSubscription = async () => {
            if (!user || !activeCompany) {
                setSubscription(null);
                return;
            }
            try {
                const subscriptionsRef = collection(db, `customers/${user.uid}/subscriptions`);
                const q = query(subscriptionsRef, where('status', 'in', ['trialing', 'active']), limit(1));
                const subscriptionSnap = await getDocs(q);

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
            } catch (error) {
                console.error("Error fetching subscription:", error);
                setSubscription(null);
            }
        };

        fetchSubscription();

    }, [companies, loading, activeCompany?.id, needsCompanySetup, user, companyRoles, activeRole]);

    const setActiveCompany = useCallback((companyId: string) => {
        const newActiveCompany = companies.find(c => c.id === companyId);
        if (newActiveCompany) {
            setActiveCompanyState(newActiveCompany);
            setActiveRole(companyRoles[newActiveCompany.id] || null);
            localStorage.setItem('activeCompanyId', companyId);
        }
    }, [companies, companyRoles]);

    const createCompanyForUser = useCallback(async (companyName: string) => {
        if (!user) return { error: "User not authenticated" };

        try {
            await runTransaction(db, async (transaction) => {
                const newCompanyRef = doc(collection(db, 'companies'));
                const userRef = doc(db, 'users', user.uid);
                const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, user.uid);

                // 1. Create company info
                transaction.set(companyInfoRef, {
                    name: companyName,
                    ownerUid: user.uid,
                    createdAt: serverTimestamp(),
                });

                // 2. Update user document with the new company role
                transaction.set(userRef, { 
                    companies: { [newCompanyRef.id]: 'admin' } 
                }, { merge: true });

                // 3. Create member document in the company
                transaction.set(memberRef, {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName,
                    photoURL: user.photoURL,
                    role: 'admin',
                });
            });
            
            // Reload to re-trigger the company fetching logic
            window.location.reload(); 

            return { error: null };
        } catch (error: any) {
            console.error("Error creating company for existing user:", error);
            return { error };
        }
    }, [user]);

    const setupUserAndCompany = useCallback(async (newUser: User, companyName: string) => {
        try {
            await runTransaction(db, async (transaction) => {
                const userRef = doc(db, 'users', newUser.uid);
                const invitationsQuery = query(
                    collection(db, "invitations"),
                    where("email", "==", newUser.email),
                    where("status", "==", "pending")
                );

                const invitationsSnapshot = await getDocs(invitationsQuery);
                
                if (!invitationsSnapshot.empty) {
                    const invitationDoc = invitationsSnapshot.docs[0];
                    const invitationData = invitationDoc.data();
                    const { companyId, role } = invitationData;
                    
                    transaction.set(userRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        createdAt: serverTimestamp(),
                        companies: { [companyId]: role },
                        stripeId: null,
                    });

                    // Add user to the members subcollection
                    const memberRef = doc(db, `companies/${companyId}/members`, newUser.uid);
                    transaction.set(memberRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        role,
                    });

                    transaction.update(invitationDoc.ref, { status: "accepted", acceptedAt: serverTimestamp(), acceptedByUid: newUser.uid });

                } else {
                    const newCompanyRef = doc(collection(db, 'companies'));
                    const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                    const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, newUser.uid);

                    transaction.set(companyInfoRef, {
                        name: companyName,
                        ownerUid: newUser.uid,
                        createdAt: serverTimestamp(),
                    });

                    transaction.set(userRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        createdAt: serverTimestamp(),
                        companies: { [newCompanyRef.id]: 'admin' },
                        stripeId: null,
                    });

                    // Add creator as the first member
                    transaction.set(memberRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        role: 'admin',
                    });
                }
            });
             window.location.reload(); // Reload to fetch new company data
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
            'production_batches'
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
                console.log(`Successfully deleted all documents from ${collectionName}.`);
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
            // We only add to the invitations collection. The user will be added to the `members`
            // subcollection when they accept the invitation and sign up.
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

    return (
        <CompanyContext.Provider value={{ companies, activeCompany, activeRole, subscription, needsCompanySetup, setActiveCompany, createCompanyForUser, setupUserAndCompany, resetCompanyData, inviteMember, updateCompanyInfo, loading }}>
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
