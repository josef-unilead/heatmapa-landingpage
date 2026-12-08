alter table public.partner_inquiries
  add column if not exists phone text;

alter table public.partner_inquiries
  drop constraint if exists partner_inquiries_phone_check;

alter table public.partner_inquiries
  add constraint partner_inquiries_phone_check
  check (phone is null or char_length(phone) between 9 and 16);
