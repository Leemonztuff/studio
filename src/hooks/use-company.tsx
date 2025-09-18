

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc, query, where, updateDoc, Timestamp, limit, onSnapshot, arrayUnion } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { useAuth, User } from './use-auth';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';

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

type UserRole = "admin" | "salesperson" | "operator" | "accountant";

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    activeRole: UserRole | null;
    subscription: Subscription | null;
    needsCompanySetup: boolean;
    setActiveCompany: (companyId: string) => void;
    createCompanyForUser: (companyName: string) => Promise<{error: any}>;
    setupUserAndCompany: (signUpData: SignUpData) => Promise<{error?: any}>;
    resetCompanyData: () => Promise<{error: any}>;
    inviteMember: (email: string, role: string) => Promise<{error?: any}>;
    updateCompanyInfo: (data: CompanyUpdateInput) => Promise<{error?: any}>;
    loading: boolean;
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

    const getCollection = useCallback((collectionName: string) => {
        if (!activeCompany) throw new Error("No active company found");
        return collection(db, `companies/${activeCompany.id}/${collectionName}`);
    }, [activeCompany]);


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

        setLoading(true);
        const userRef = doc(db, 'users', user.uid);

        const unsubscribe = onSnapshot(userRef, async (userSnap) => {
             // It might take a moment for the user doc to be created after signup.
            if (!userSnap.exists()) {
                // This can happen briefly during signup. We wait for the user doc to be created.
                // If it persists, it means the user doc was never created.
                console.warn("User document not found yet for UID:", user.uid);
                // We don't set `needsCompanySetup` to true here immediately, 
                // because the doc might just be in the process of being created.
                // The logic below will handle it.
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

    // Set active company and role, and fetch subscription
    useEffect(() => {
        if (loading || companies.length === 0) {
             if (!loading && !needsCompanySetup && user && Object.keys(companyRoles).length === 0) {
                setNeedsCompanySetup(true);
            }
            return;
        };

        const selectActiveCompany = () => {
            const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
            let companyToSelect = companies.find(c => c.id === lastActiveCompanyId);

            if (!companyToSelect && companies.length > 0) {
                companyToSelect = companies[0];
            }
            
            if (companyToSelect) {
                setActiveCompanyState(companyToSelect);
                setActiveRole(companyRoles[companyToSelect.id] || null);
                localStorage.setItem('activeCompanyId', companyToSelect.id);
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

    }, [companies, loading, activeCompany?.id, needsCompanySetup, user, companyRoles]);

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
                const userRef = doc(db, 'users', user.uid);
                const companiesCollectionRef = collection(db, 'companies');
                const newCompanyRef = doc(companiesCollectionRef);
                const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');
                const memberRef = doc(db, `companies/${newCompanyRef.id}/members`, user.uid);

                // 1. Create company info
                transaction.set(companyInfoRef, {
                    name: companyName,
                    ownerUid: user.uid,
                    createdAt: serverTimestamp(),
                });

                // 2. Create member document in the company
                transaction.set(memberRef, {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName,
                    photoURL: user.photoURL,
                    role: 'admin',
                });
                
                // 3. Update the user's company map
                 transaction.update(userRef, {
                    [`companies.${newCompanyRef.id}`]: 'admin'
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
            const { user: newUser, error: signUpError } = await signUpWithEmail(
                signUpData.name,
                signUpData.email,
                signUpData.password
            );

            if (signUpError || !newUser) {
                throw signUpError || new Error("User creation failed.");
            }

            await runTransaction(db, async (transaction) => {
                const userRef = doc(db, 'users', newUser.uid);
                const userSnap = await transaction.get(userRef);
                if (!userSnap.exists()) {
                    throw new Error("User document does not exist, something went wrong during sign up.");
                }

                // Check for pending invitations for this email
                const invitationsRef = collection(db, 'invitations');
                const invQuery = query(invitationsRef, where("email", "==", signUpData.email), where("status", "==", "pending"), limit(1));
                
                // Firestore transactions require all reads to be done before any writes.
                const invQuerySnapshot = await getDocs(invQuery);

                if (!invQuerySnapshot.empty) {
                    // Invitation found, join existing company
                    const invitationDoc = invQuerySnapshot.docs[0];
                    const invitationData = invitationDoc.data();
                    
                    const companyId = invitationData.companyId;
                    const role = invitationData.role;

                    // Add user to the members subcollection
                    const memberRef = doc(db, `companies/${companyId}/members`, newUser.uid);
                    transaction.set(memberRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: signUpData.name,
                        photoURL: newUser.photoURL,
                        role: role,
                    });

                    // Add the company/role to the user's document
                    transaction.update(userRef, {
                        [`companies.${companyId}`]: role
                    });

                    // Mark invitation as accepted
                    transaction.update(invitationDoc.ref, {
                        status: 'accepted',
                        acceptedAt: serverTimestamp(),
                        acceptedByUid: newUser.uid,
                    });

                } else {
                    // No invitation, create a new company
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
    }, [signUpWithEmail]);

    const resetCompanyData = useCallback(async () => {
        if (!activeCompany) return { error: "No active company selected" };

        const collectionsToDelete = [
            'clients', 'products', 'supplies', 'suppliers', 'carriers', 'covenants', 
            'pricelists', 'warehouses', 'orders', 'proforma_invoices', 
            'delivery_notes', 'invoices', 'receipts', 'purchases', 'expenses', 
            'cash_flow_entries', 'treasury_accounts', 'work_orders', 
            'production_batches', 'inventory_adjustments'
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
