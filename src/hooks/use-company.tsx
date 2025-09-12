"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, getDoc, getDocs, collection, query, where } from 'firebase/firestore';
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
            setLoading(false);
            return;
        }

        const fetchCompanies = async () => {
            setLoading(true);
            try {
                const userDocRef = doc(db, 'users', user.uid);
                const userDocSnap = await getDoc(userDocRef);

                if (!userDocSnap.exists()) {
                    console.warn("User document not found.");
                     // Create a demo company for new users for now
                    setCompanies([{id: "demo-company-123", name: "Empresa de Demostración"}]);
                    return;
                }
                
                const userData = userDocSnap.data();
                const roles = userData.roles || {};
                const companyIds = Object.keys(roles);

                if (companyIds.length === 0) {
                     setCompanies([{id: "demo-company-123", name: "Empresa de Demostración"}]);
                    return;
                }

                const companiesData: Company[] = [];
                for(const companyId of companyIds) {
                    const companyInfoDocRef = doc(db, `companies/${companyId}/info`);
                    const companyInfoSnap = await getDoc(companyInfoDocRef);
                    if(companyInfoSnap.exists()){
                         companiesData.push({ id: companyId, ...companyInfoSnap.data() } as Company);
                    }
                }
                
                setCompanies(companiesData);

            } catch (error) {
                console.error("Error fetching user companies:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchCompanies();
    }, [user]);

    // Set active company
    useEffect(() => {
        if (companies.length > 0) {
            const lastActiveCompanyId = localStorage.getItem('activeCompanyId');
            const companyToSelect = companies.find(c => c.id === lastActiveCompanyId) || companies[0];
            setActiveCompanyState(companyToSelect);
        } else {
            setActiveCompanyState(null);
        }
    }, [companies]);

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
