-- Alertes sur l'appli iPhone : un appareil peut aussi être inscrit chez Apple (APNs).
alter table public.push_devices drop constraint push_devices_kind_check;
alter table public.push_devices add constraint push_devices_kind_check check (kind in ('fcm','web','apns'));
alter table public.push_devices drop constraint push_devices_check;
alter table public.push_devices add constraint push_devices_check check (
  kind = 'fcm'
  or (kind = 'apns' and token ~ '^[0-9a-f]{64,200}$')
  or (kind = 'web' and p256dh is not null and auth is not null and token ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/')
);
