-- SMS-delivered OTP as a backup 2FA verification path, alongside TOTP and
-- backup codes -- for someone who already has TOTP set up but has lost
-- access to their authenticator app temporarily. Hashed like backup codes
-- (never store the plain code), single-use, short expiry.
alter table users add column sms_otp_code_hash text;
alter table users add column sms_otp_expires_at timestamptz;

alter table partner_contacts add column sms_otp_code_hash text;
alter table partner_contacts add column sms_otp_expires_at timestamptz;
