begin;
-- The HTML email control and direct RPCs both require one recipient.
-- Special characters allowed in a local part are URL-encoded by the mail action.
alter domain rm.mailbox add constraint single_recipient_address check (
  value ~ $email$^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?([.][A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$$email$
);
commit;
