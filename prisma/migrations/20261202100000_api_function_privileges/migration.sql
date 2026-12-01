-- A role-specific REVOKE does not remove EXECUTE inherited from PUBLIC.
-- Preserve the runtime roles' existing effective rights, without exposing them
-- to API roles. Trigger functions cannot be invoked as ordinary SQL functions.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  public.stridebrain_reject_immutable_change(),
  public.stridebrain_guard_internal_review_action(),
  public.stridebrain_guard_internal_review_proposal(),
  public.stridebrain_issued_quote_immutable(),
  public.stridebrain_issued_quote_item_immutable(),
  public.sb_price_identity(text)
TO stridebrain_app, stridebrain_identity;
-- PostgreSQL's default PUBLIC function grant is global. A schema-scoped revoke
-- cannot remove it. Future functions need explicit grants from their owner.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
