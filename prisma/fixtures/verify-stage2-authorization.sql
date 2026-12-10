DO $$
DECLARE
  value_count integer;
  relation_mismatches integer;
BEGIN
  SELECT count(*) INTO value_count
  FROM "MembershipCapabilityGrant"
  WHERE "organizationId" = 'org_horizon' AND id IN ('grant_mei_actual_allow','grant_viewer_actual_deny','grant_viewer_propose_deny','grant_viewer_create_deny','grant_viewer_assign_deny');
  IF value_count <> 5 THEN
    RAISE EXCEPTION 'Expected five original Horizon explicit capability grants, found %', value_count;
  END IF;

  SELECT count(*) INTO value_count
  FROM "MembershipCapabilityGrant"
  WHERE "membershipId" = 'membership_horizon_mei'
    AND "capability" = 'commercial:actual-read'
    AND "effect" = 'ALLOW';
  IF value_count <> 1 THEN
    RAISE EXCEPTION 'Mei must have one explicit actual-read ALLOW grant';
  END IF;

  SELECT count(*) INTO value_count
  FROM "MembershipCapabilityGrant"
  WHERE "membershipId" = 'membership_horizon_viewer'
    AND "effect" = 'DENY'
    AND "capability" IN (
      'commercial:actual-read',
      'action:internal-review:propose',
      'action:internal-review:create',
      'action:assign'
    );
  IF value_count <> 4 THEN
    RAISE EXCEPTION 'Viewer must have explicit DENY grants for actual costs and action writes';
  END IF;

  SELECT count(*) INTO value_count
  FROM "ProjectAssignment"
  WHERE "membershipId" = 'membership_horizon_finance'
    AND "organizationId" = 'org_horizon'
    AND "projectId"=ANY(ARRAY[
    'prj_xinyi_026','prj_neihu_021','prj_zhongshan_018','prj_nanjing_023',
    'prj_daan_016','prj_songshan_020','prj_banqiao_015','prj_hist_001',
    'prj_hist_002','prj_hist_003','prj_hist_004','prj_hist_005',
    'prj_hist_006','prj_hist_007','prj_hist_008','prj_hist_009',
    'prj_hist_010','prj_hist_011','prj_hist_012','prj_hist_013',
    'prj_hist_014','prj_hist_015','prj_hist_016','prj_hist_017',
    'prj_hist_018','prj_active_001','prj_active_002','prj_active_003',
    'prj_active_004'
  ]::text[]); -- Original fixture identities only.
  IF value_count <> 29 THEN
    RAISE EXCEPTION 'Financial Reviewer must be assigned to all 29 Horizon projects, found %', value_count;
  END IF;

  SELECT count(*) INTO value_count
  FROM "DemoSession"
  WHERE "organizationId" = 'org_horizon' AND id IN ('fixture_expired_session','fixture_revoked_session');
  IF value_count <> 2 THEN
    RAISE EXCEPTION 'Expected two deliberately invalid fixture sessions, found %', value_count;
  END IF;

  SELECT count(*) INTO value_count
  FROM "DemoSession"
  WHERE "id" = 'fixture_expired_session'
    AND "expiresAt" < TIMESTAMP '2026-11-14 00:00:00'
    AND "revokedAt" IS NULL;
  IF value_count <> 1 THEN
    RAISE EXCEPTION 'Expected one expired fixture session';
  END IF;

  SELECT count(*) INTO value_count
  FROM "DemoSession"
  WHERE "id" = 'fixture_revoked_session'
    AND "revokedAt" IS NOT NULL
    AND "expiresAt" > "revokedAt";
  IF value_count <> 1 THEN
    RAISE EXCEPTION 'Expected one revoked fixture session';
  END IF;

  SELECT count(*) INTO value_count
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'DemoSession'
    AND lower(column_name) IN ('token', 'rawtoken', 'secret', 'credential');
  IF value_count <> 0 THEN
    RAISE EXCEPTION 'DemoSession must not persist raw token or credential columns';
  END IF;

  SELECT count(*) INTO value_count
  FROM "DemoSession"
  WHERE "tokenHash" !~ '^[0-9a-f]{64}$';
  IF value_count <> 0 THEN
    RAISE EXCEPTION 'All stored session credentials must be SHA-256 hashes';
  END IF;

  SELECT count(*) INTO value_count
  FROM pg_constraint
  WHERE conname IN (
    'MembershipCapabilityGrant_capability_check',
    'DemoSession_tokenHash_check',
    'DemoSession_locale_check',
    'DemoSession_expiry_check',
    'DemoSession_revocation_check',
    'MembershipCapabilityGrant_membership_organization_fkey',
    'DemoSession_membership_organization_fkey'
  );
  IF value_count <> 7 THEN
    RAISE EXCEPTION 'Expected seven Stage 2 database constraints, found %', value_count;
  END IF;

  BEGIN
    INSERT INTO "MembershipCapabilityGrant" (
      "id", "organizationId", "membershipId", "capability", "effect", "createdAt", "updatedAt"
    ) VALUES (
      'verify_invalid_capability', 'org_horizon', 'membership_horizon_mei',
      'browser:choose-role', 'ALLOW', NOW(), NOW()
    );
    RAISE EXCEPTION 'Database accepted an unrecognized capability';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO "DemoSession" (
      "id", "organizationId", "membershipId", "tokenHash", "preferredLocale",
      "issuedAt", "expiresAt"
    ) VALUES (
      'verify_raw_token', 'org_horizon', 'membership_horizon_mei', 'raw-secret-token',
      'zh-TW', NOW(), NOW() + INTERVAL '1 hour'
    );
    RAISE EXCEPTION 'Database accepted a raw/non-hash session credential';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO "DemoSession" (
      "id", "organizationId", "membershipId", "tokenHash", "preferredLocale",
      "issuedAt", "expiresAt"
    ) VALUES (
      'verify_cross_org_session', 'org_northern', 'membership_horizon_mei', repeat('c', 64),
      'zh-TW', NOW(), NOW() + INTERVAL '1 hour'
    );
    RAISE EXCEPTION 'Database accepted a cross-organization session-to-membership link';
  EXCEPTION
    WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO "MembershipCapabilityGrant" (
      "id", "organizationId", "membershipId", "capability", "effect", "createdAt", "updatedAt"
    ) VALUES (
      'verify_cross_org_grant', 'org_northern', 'membership_horizon_mei',
      'project:read', 'ALLOW', NOW(), NOW()
    );
    RAISE EXCEPTION 'Database accepted a cross-organization grant-to-membership link';
  EXCEPTION
    WHEN foreign_key_violation THEN NULL;
  END;

  SELECT count(*) INTO relation_mismatches FROM (
    SELECT grant_row."id"
    FROM "MembershipCapabilityGrant" grant_row
    JOIN "Membership" m ON m."id" = grant_row."membershipId"
    WHERE grant_row."organizationId" <> m."organizationId"

    UNION ALL

    SELECT session_row."id"
    FROM "DemoSession" session_row
    JOIN "Membership" m ON m."id" = session_row."membershipId"
    WHERE session_row."organizationId" <> m."organizationId"
  ) mismatches;

  IF relation_mismatches <> 0 THEN
    RAISE EXCEPTION 'Cross-organization Stage 2 authorization relations found: %', relation_mismatches;
  END IF;

  RAISE NOTICE 'Stage 2 authorization fixture verified: explicit grants, bounded assignments, hash-only invalid sessions, and composite tenant links are valid.';
END $$;
