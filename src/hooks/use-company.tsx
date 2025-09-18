

"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, runTransaction, serverTimestamp, getDocs, writeBatch, deleteDoc, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './use-auth';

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

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    needsCompanySetup: boolean;
    setActiveCompany: (companyId: string) => void;
    createCompanyForUser: (companyName: string) => Promise<{error: any}>;
    resetCompanyData: () => Promise<{error: any}>;
    inviteMember: (email: string, role: string) => Promise<{error?: any}>;
    loading: boolean;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export const CompanyProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [activeCompany, setActiveCompanyState] = useState<Company | null>(null);
    const [needsCompanySetup, setNeedsCompanySetup] = useState(false);
    const [loading, setLoading] = useState(true);

    // Fetch user's companies based on their roles document
    useEffect(() => {
        if (!user) {
            setCompanies([]);
            setActiveCompanyState(null);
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
                
                const companyRoles = userDocSnap.data().companies;
                const companyIds = Object.keys(companyRoles);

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

    // Set active company
    useEffect(() => {
        if (loading || needsCompanySetup) return; 

        if (companies.length > 0) {
            const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
            const companyToSelect = companies.find(c => c.id === lastActiveCompanyId) || companies[0];
            if(companyToSelect && companyToSelect.id !== activeCompany?.id) {
                setActiveCompanyState(companyToSelect);
                 localStorage.setItem('activeCompanyId', companyToSelect.id);
            }
        } else if (!loading && user) {
            // If done loading, there's a user, but no companies, they need setup
            setNeedsCompanySetup(true);
        } else {
            setActiveCompanyState(null);
        }
    }, [companies, loading, activeCompany?.id, needsCompanySetup, user]);

    const setActiveCompany = useCallback((companyId: string) => {
        const newActiveCompany = companies.find(c => c.id === companyId);
        if (newActiveCompany) {
            setActiveCompanyState(newActiveCompany);
            localStorage.setItem('activeCompanyId', companyId);
        }
    }, [companies]);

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
            const invitationsRef = collection(db, `companies/${activeCompany.id}/invitations`);
            await addDoc(invitationsRef, {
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

    return (
        <CompanyContext.Provider value={{ companies, activeCompany, needsCompanySetup, setActiveCompany, createCompanyForUser, resetCompanyData, inviteMember, loading }}>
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
