
"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './use-auth';

// Simple interface for company data
export interface Company {
    id: string;
    name: string;
    // Add other company fields as needed from `companies/{companyId}/info`
}

interface CompanyContextType {
    companies: Company[];
    activeCompany: Company | null;
    setActiveCompany: (companyId: string) => void;
    loading: boolean;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export const CompanyProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [activeCompany, setActiveCompanyState] = useState<Company | null>(null);
    const [loading, setLoading] = useState(true);

    // Fetch user's companies based on their roles document
    useEffect(() => {
        if (!user) {
            setCompanies([]);
            setActiveCompanyState(null);
            setLoading(false);
            return;
        }

        const fetchCompanies = async () => {
            setLoading(true);
            try {
                const userDocRef = doc(db, 'users', user.uid);
                const userDocSnap = await getDoc(userDocRef);

                if (!userDocSnap.exists() || !userDocSnap.data()?.companies) {
                    // This user is not associated with any company yet.
                    setCompanies([]);
                    // In a real app, you might want to redirect them to a "Create Company" page.
                    console.log("Usuario no tiene empresas asignadas.");
                    return;
                }
                
                const companyRoles = userDocSnap.data().companies;
                const companyIds = Object.keys(companyRoles);

                const companyPromises = companyIds.map(async (id) => {
                    const companyInfoDocRef = doc(db, `companies/${id}/info`, 'data'); // Assuming 'info' doc exists
                    const companyInfoSnap = await getDoc(companyInfoDocRef);
                    return companyInfoSnap.exists() 
                        ? { id, ...companyInfoSnap.data() } as Company 
                        : null;
                });
                
                const fetchedCompanies = (await Promise.all(companyPromises)).filter(Boolean) as Company[];
                setCompanies(fetchedCompanies);

            } catch (error) {
                console.error("Error fetching user companies:", error);
                // Handle error, maybe show a toast
            } finally {
                setLoading(false);
            }
        };

        fetchCompanies();
    }, [user]);

    // Set active company
    useEffect(() => {
        if (loading) return; // Wait for companies to be loaded

        if (companies.length > 0) {
            const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
            const companyToSelect = companies.find(c => c.id === lastActiveCompanyId) || companies[0];
            if(companyToSelect.id !== activeCompany?.id) {
                setActiveCompanyState(companyToSelect);
            }
        } else {
            setActiveCompanyState(null);
        }
    }, [companies, loading, activeCompany?.id]);

    const setActiveCompany = useCallback((companyId: string) => {
        const newActiveCompany = companies.find(c => c.id === companyId);
        if (newActiveCompany) {
            setActiveCompanyState(newActiveCompany);
            localStorage.setItem('activeCompanyId', companyId);
        }
    }, [companies]);

    // This is a temporary solution for the demo to ensure there's at least one company
    // In a real application, you would guide the user to create a company if they don't have one.
    useEffect(() => {
      if (!loading && user && companies.length === 0) {
        console.log("No companies found for user. Using demo company as a fallback.");
        const demoCompany: Company = {id: "demo-company-123", name: "Empresa de Demostración"};
        setCompanies([demoCompany]);
        setActiveCompanyState(demoCompany);
      }
    }, [loading, user, companies]);


    return (
        <CompanyContext.Provider value={{ companies, activeCompany, setActiveCompany, loading }}>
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
