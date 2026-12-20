import { describe, it, expect } from 'vitest';
import { rolePermissionsMap } from '../services/authService';
import { formatSmartBidCurrency, getStatusPillClasses } from '../pages/smartbid/components/SmartBidHelpers';
import type { Permission, UserRole } from '../types';

describe('InfraPulse SmartBid RBAC & Helper Unit Tests', () => {
  const smartBidPermissions: Permission[] = [
    'SMARTBID_VIEW',
    'SMARTBID_TENDER_CREATE',
    'SMARTBID_TENDER_PUBLISH',
    'SMARTBID_BID_SUBMIT',
    'SMARTBID_EVALUATE_TECHNICAL',
    'SMARTBID_OPEN_FINANCIAL',
    'SMARTBID_EVALUATE_FINANCIAL',
    'SMARTBID_AWARD_MANAGE',
    'SMARTBID_EXECUTION_VERIFY',
    'SMARTBID_AUDIT_VIEW',
  ];

  it('grants Platform Admin all 10 SmartBid permissions', () => {
    const perms = rolePermissionsMap.PLATFORM_ADMIN;
    for (const p of smartBidPermissions) {
      expect(perms).toContain(p);
    }
  });

  it('enforces least-privilege separation across all 5 internal roles', () => {
    const checkRole = (role: UserRole) => rolePermissionsMap[role];

    // Vendor can submit bids and view marketplace, never create/publish tenders or evaluate/award
    expect(checkRole('VENDOR')).toContain('SMARTBID_VIEW');
    expect(checkRole('VENDOR')).toContain('SMARTBID_BID_SUBMIT');
    expect(checkRole('VENDOR')).not.toContain('SMARTBID_TENDER_CREATE');
    expect(checkRole('VENDOR')).not.toContain('SMARTBID_EVALUATE_TECHNICAL');
    expect(checkRole('VENDOR')).not.toContain('SMARTBID_OPEN_FINANCIAL');
    expect(checkRole('VENDOR')).not.toContain('SMARTBID_AWARD_MANAGE');

    // Field Engineer can verify post-award execution commitments, never touch financial bids
    expect(checkRole('FIELD_ENGINEER')).toContain('SMARTBID_VIEW');
    expect(checkRole('FIELD_ENGINEER')).toContain('SMARTBID_EXECUTION_VERIFY');
    expect(checkRole('FIELD_ENGINEER')).not.toContain('SMARTBID_EVALUATE_FINANCIAL');
    expect(checkRole('FIELD_ENGINEER')).not.toContain('SMARTBID_OPEN_FINANCIAL');
    expect(checkRole('FIELD_ENGINEER')).not.toContain('SMARTBID_AWARD_MANAGE');

    // Finance Officer can unseal and evaluate financial envelopes, never create tenders or override technical evals
    expect(checkRole('FINANCE_OFFICER')).toContain('SMARTBID_VIEW');
    expect(checkRole('FINANCE_OFFICER')).toContain('SMARTBID_OPEN_FINANCIAL');
    expect(checkRole('FINANCE_OFFICER')).toContain('SMARTBID_EVALUATE_FINANCIAL');
    expect(checkRole('FINANCE_OFFICER')).not.toContain('SMARTBID_TENDER_CREATE');
    expect(checkRole('FINANCE_OFFICER')).not.toContain('SMARTBID_EVALUATE_TECHNICAL');

    // Project Manager can create tenders, evaluate technical & verify execution, while Admin retains publication & award authority
    expect(checkRole('PROJECT_MANAGER')).toContain('SMARTBID_TENDER_CREATE');
    expect(checkRole('PROJECT_MANAGER')).toContain('SMARTBID_EVALUATE_TECHNICAL');
    expect(checkRole('PROJECT_MANAGER')).toContain('SMARTBID_EXECUTION_VERIFY');
    expect(checkRole('PROJECT_MANAGER')).not.toContain('SMARTBID_TENDER_PUBLISH');
    expect(checkRole('PROJECT_MANAGER')).not.toContain('SMARTBID_OPEN_FINANCIAL');
    expect(checkRole('PROJECT_MANAGER')).not.toContain('SMARTBID_AWARD_MANAGE');
  });

  it('redacts sealed amounts cleanly in currency formatting', () => {
    expect(formatSmartBidCurrency(null)).toBe('Sealed');
    expect(formatSmartBidCurrency(undefined)).toBe('Sealed');
    expect(formatSmartBidCurrency(1250000, 'INR')).toContain('12,50,000');
  });

  it('maps procurement & anomaly statuses to semantic pill tokens', () => {
    expect(getStatusPillClasses('AWARDED')).toContain('emerald');
    expect(getStatusPillClasses('UNDER_EVALUATION')).toContain('blue');
    expect(getStatusPillClasses('CLARIFICATION_REQUIRED')).toContain('amber');
    expect(getStatusPillClasses('FAIL_COI_DECLARED')).toContain('rose');
  });
});
