-- 1) Public bucket files stay reachable by direct URL; remove the broad rule that also allowed listing every file.
DROP POLICY IF EXISTS "Allow anonymous reads from hearts bucket" ON storage.objects;

-- 2) Guest (anonymous sign-in) sessions must not pass the rules written for real accounts.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categories','drawings','hearts_loop_video','location_likes','locations',
    'profiles','security_logs','video_generation','video_jobs'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Block guest sessions" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "Block guest sessions" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated '
      || 'USING (((SELECT auth.jwt()) ->> ''is_anonymous'')::boolean IS NOT TRUE) '
      || 'WITH CHECK (((SELECT auth.jwt()) ->> ''is_anonymous'')::boolean IS NOT TRUE)',
      t
    );
  END LOOP;
END $$;