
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
            setCompanies([]);
            setActiveCompanyState(null);
            setLoading(false);
            return;
        }

        const fetchCompanies = async () => {
            setLoading(true);
            try {
                // For demonstration, we'll use a hardcoded demo company
                // In a real scenario, you'd fetch this from the user's profile or roles
                const demoCompany: Company = {id: "demo-company-123", name: "Empresa de Demostración"};
                setCompanies([demoCompany]);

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
