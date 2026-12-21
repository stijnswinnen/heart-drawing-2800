-- Hearts bucket: remove unbound upload policies
DROP POLICY IF EXISTS "Allow anonymous uploads to hearts bucket" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload hearts" ON storage.objects;

-- Signed-in users may only add files they own, named after their own user id.
-- Anonymous submissions go through the upload-anonymous-heart edge function.
CREATE POLICY "Users can upload own hearts"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'hearts'
  AND owner_id = (SELECT auth.uid())::text
  AND name ~ ('^u' || left((SELECT auth.uid())::text, 8) || '_[0-9a-f-]{36}\.png$')
);

-- video_generation: internal bookkeeping, admins only
DROP POLICY IF EXISTS "Anyone can view video generation status" ON public.video_generation;

CREATE POLICY "Admins can view video generation status"
ON public.video_generation
FOR SELECT
TO authenticated
USING (public.is_admin());

REVOKE SELECT ON public.video_generation FROM anon;