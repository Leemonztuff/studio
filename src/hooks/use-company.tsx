

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc, query, where, updateDoc } from 'firebase/firestore';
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

export type CompanyUpdateInput = Omit<Company, 'id'>;

type UserRole = "admin" | "salesperson" | "operator" | "accountant";

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    activeRole: UserRole | null;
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
    const [needsCompanySetup, setNeedsCompanySetup] = useState(false);
    const [loading, setLoading] = useState(true);

    // Fetch user's companies and roles based on their user document
    useEffect(() => {
        if (!user) {
            setCompanies([]);
            setActiveCompanyState(null);
            setActiveRole(null);
            setCompanyRoles({});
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

    // Set active company and role
    useEffect(() => {
        if (loading || needsCompanySetup) return; 

        if (companies.length > 0) {
            const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
            const companyToSelect = companies.find(c => c.id === lastActiveCompanyId) || companies[0];
            
            if(companyToSelect && companyToSelect.id !== activeCompany?.id) {
                setActiveCompanyState(companyToSelect);
                setActiveRole(companyRoles[companyToSelect.id] || null);
                localStorage.setItem('activeCompanyId', companyToSelect.id);
            } else if (companyToSelect && companyToSelect.id === activeCompany?.id) {
                // This handles the case where companies are loaded, but role isn't set yet
                const currentRole = companyRoles[companyToSelect.id];
                if (activeRole !== currentRole) {
                    setActiveRole(currentRole || null);
                }
            }
        } else if (!loading && user) {
            // If done loading, there's a user, but no companies, they need setup
            setNeedsCompanySetup(true);
        } else {
            setActiveCompanyState(null);
            setActiveRole(null);
        }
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
                    // --- User was invited ---
                    const invitationDoc = invitationsSnapshot.docs[0];
                    const invitationData = invitationDoc.data();
                    const { companyId, role } = invitationData;
                    
                    // 1. Add company and role to user's document
                    transaction.set(userRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        createdAt: serverTimestamp(),
                        companies: { [companyId]: role },
                        stripeId: null,
                    });

                    // 2. Mark invitation as accepted
                    transaction.update(invitationDoc.ref, { status: "accepted", acceptedAt: serverTimestamp(), acceptedByUid: newUser.uid });

                } else {
                    // --- New user creating their own company ---
                    const newCompanyRef = doc(collection(db, 'companies'));
                    const companyInfoRef = doc(db, `companies/${newCompanyRef.id}/info`, 'data');

                    // 1. Create company info
                    transaction.set(companyInfoRef, {
                        name: companyName,
                        ownerUid: newUser.uid,
                        createdAt: serverTimestamp(),
                    });

                    // 2. Create user document with company role
                    transaction.set(userRef, {
                        uid: newUser.uid,
                        email: newUser.email,
                        displayName: newUser.displayName,
                        photoURL: newUser.photoURL,
                        createdAt: serverTimestamp(),
                        companies: { [newCompanyRef.id]: 'admin' },
                        stripeId: null,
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
             // Reload to reflect changes across the app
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
            
            // Update local state to reflect changes immediately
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
        <CompanyContext.Provider value={{ companies, activeCompany, activeRole, needsCompanySetup, setActiveCompany, createCompanyForUser, setupUserAndCompany, resetCompanyData, inviteMember, updateCompanyInfo, loading }}>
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

    
    
