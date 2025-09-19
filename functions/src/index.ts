/**
 * @fileOverview Cloud Functions for PymeWise to manage Custom Claims.
 */

import * as logger from "firebase-functions/logger";
import {onDocumentWritten} from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";

admin.initializeApp();

/**
 * Triggered when a user's document in the /users collection is written.
 * It reads the user's companies map and sets custom claims accordingly.
 * This ensures that the user's authentication token contains their company
 * roles, allowing for secure and efficient permission checks in Firestore rules.
 */
export const setUserCompaniesClaim = onDocumentWritten("users/{userId}",
  async (event) => {
    const userId = event.params.userId;
    const afterData = event.data?.after.data();

    // If there's no data after the write, or no 'companies' field, do nothing.
    if (!afterData || !afterData.companies) {
      logger.log(`No companies field for user ${userId}, no claims to set.`);
      return null;
    }

    const userCompanies = afterData.companies;

    try {
      // Set custom user claims on the user's authentication token.
      await admin.auth().setCustomUserClaims(userId, {companies: userCompanies});
      logger.log(
        `Successfully set custom claims for user ${userId}:`, userCompanies
      );
      return {success: true};
    } catch (error) {
      logger.error(`Error setting custom claims for user ${userId}:`, error);
      return {error: "Failed to set custom claims."};
    }
  });
