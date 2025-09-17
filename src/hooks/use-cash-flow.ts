
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface CashFlowEntry {
  id: string;
  date: Timestamp;
  type: "income" | "expense" | "transfer";
  amount: number;
  treasuryAccountId: string;
  treasuryAccountName?: string; // This can be populated via a join/lookup if needed
  description: string;
  relatedDocumentId: string;
  relatedDocumentType: string;
  createdAt: Timestamp;
}

export function useCashFlow() {
  const {
    data: entries,
    loading,
    error,
  } = useCollection<CashFlowEntry>("cash_flow_entries", "date");

  return { entries, loading, error };
}
