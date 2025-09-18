
"use client";

import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, DocumentData } from 'firebase/firestore';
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

        setLoading(true);
        setError(null);
        
        // Listen for changes in the new `members` subcollection
        const membersRef = collection(db, `companies/${activeCompany.id}/members`);
        const q = query(membersRef);
        
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const members: TeamMember[] = [];
            querySnapshot.forEach(doc => {
                const data = doc.data();
                members.push({
                    uid: data.uid,
                    email: data.email,
                    displayName: data.displayName,
                    photoURL: data.photoURL,
                    role: data.role
                });
            });
            setTeamMembers(members);
            setLoading(false);
        }, (err: any) => {
             console.error("Error fetching team members:", err);
             setError(err);
             setLoading(false);
        });

        return () => unsubscribe();
    }, [activeCompany]);

    return { teamMembers, loading, error };
}
