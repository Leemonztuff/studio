
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useCallback } from "react";
import { runTransaction, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "./use-company";

export interface TreasuryAccount {
  id: string;
  name: string;
  type: "cash" | "bank" | "virtual";
  initialBalance: number;
  currentBalance: number;
  currency: string;
  isDefault?: boolean;
  createdAt: Timestamp;
}

export type TreasuryAccountInput = {
  name: string;
  type: TreasuryAccount['type'];
  initialBalance: number;
  isDefault?: boolean;
  currency: string;
};

export function useTreasuryAccounts() {
  const { activeCompany } = useCompany();
  const {
    data: accounts,
    loading,
    addItem: baseAddItem,
    updateItem: baseUpdateItem,
    deleteItem: deleteAccount,
  } = useCollection<TreasuryAccount>("treasury_accounts");

  const addAccount = useCallback(async (accountData: TreasuryAccountInput) => {
    const dataToSave = {
      ...accountData,
      currentBalance: accountData.initialBalance,
      isDefault: accountData.isDefault ?? false,
    };
    await baseAddItem(dataToSave as any);
  }, [baseAddItem]);
  
  const updateAccount = useCallback(async (accountId: string, accountData: Partial<TreasuryAccountInput>) => {
    if (!activeCompany) throw new Error("No active company");

    await runTransaction(db, async (transaction) => {
      const accountRef = doc(db, `companies/${activeCompany.id}/treasury_accounts`, accountId);
      const accountSnap = await transaction.get(accountRef);
      if (!accountSnap.exists()) throw new Error("Account not found");

      const oldData = accountSnap.data() as TreasuryAccount;
      let newBalance = oldData.currentBalance;

      // If initialBalance is changed, adjust currentBalance accordingly
      if (accountData.initialBalance !== undefined && accountData.initialBalance !== oldData.initialBalance) {
        const diff = accountData.initialBalance - oldData.initialBalance;
        newBalance += diff;
      }
      
      const updateData = {
        ...accountData,
        currentBalance: newBalance
      };

      transaction.update(accountRef, updateData);
    });

  }, [activeCompany, baseUpdateItem]);

  return { accounts, loading, addAccount, updateAccount, deleteAccount };
}
