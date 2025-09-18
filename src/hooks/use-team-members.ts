
"use client";

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, DocumentData } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useCompany } from './use-company';

export interface TeamMember {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    role: string;
}

export function useTeamMembers() {    
    const { activeCompany } = useCompany();
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        if (!activeCompany) {
            setTeamMembers([]);
            setLoading(false);
            return;
        }

        const fetchTeamMembers = async () => {
            setLoading(true);
            setError(null);
            try {
                // Firestore queries for map fields require dot notation.
                // This query finds all users where the map 'companies' has a field with the key of our active company ID.
                const usersRef = collection(db, 'users');
                const q = query(usersRef, where(`companies.${activeCompany.id}`, 'in', ['admin', 'salesperson', 'operator', 'accountant']));
                
                const querySnapshot = await getDocs(q);
                const members: TeamMember[] = [];
                querySnapshot.forEach(doc => {
                    const data = doc.data();
                    members.push({
                        uid: data.uid,
                        email: data.email,
                        displayName: data.displayName,
                        photoURL: data.photoURL,
                        role: data.companies[activeCompany.id] // Get the role for the active company
                    });
                });
                setTeamMembers(members);
            } catch (err: any) {
                console.error("Error fetching team members:", err);
                setError(err);
            } finally {
                setLoading(false);
            }
        };

        fetchTeamMembers();
    }, [activeCompany]);

    return { teamMembers, loading, error };
}
