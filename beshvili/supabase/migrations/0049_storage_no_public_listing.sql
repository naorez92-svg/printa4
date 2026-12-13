-- Stop anyone with the (public) anon key from LISTING the child-photos and
-- teacher-logos buckets.
--
-- 0011 / 0022 created a SELECT policy "for select to public using (bucket_id = …)".
-- On storage.objects a SELECT policy is what the list / search endpoints check,
-- so that policy let any visitor enumerate every user's folder and every
-- child photo. Both buckets are PUBLIC buckets: their files are still served
-- by URL through /storage/v1/object/public/… (that path does not check RLS),
-- so photos already embedded in booklets and logos keep displaying.
--
-- The owner keeps full access to her own folder ({user_id}/…): SELECT is also
-- required by the Storage API for delete and for upsert uploads, so an
-- owner-only SELECT policy replaces the public one.
--
-- Idempotent: safe to re-run.

drop policy if exists "public read child photos" on storage.objects;
drop policy if exists "public read teacher logos" on storage.objects;

drop policy if exists "owner read own child photos" on storage.objects;
create policy "owner read own child photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'child-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "owner read own teacher logo" on storage.objects;
create policy "owner read own teacher logo"
  on storage.objects for select to authenticated
  using (bucket_id = 'teacher-logos' and (storage.foldername(name))[1] = auth.uid()::text);
