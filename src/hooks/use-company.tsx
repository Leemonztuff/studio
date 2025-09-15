
"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, collection, onSnapshot, query } from 'firebase/firestore';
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
                    setCompanies([]);
                    setActiveCompanyState(null);
                    setLoading(false);
                    return;
                }
                
                const companyRoles = userDocSnap.data().companies;
                const companyIds = Object.keys(companyRoles);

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
                 localStorage.setItem('activeCompanyId', companyToSelect.id);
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
