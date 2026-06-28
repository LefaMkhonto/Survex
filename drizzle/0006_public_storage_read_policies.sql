-- Ensure public browse pages can read business and listing images.
-- Buckets are managed in Supabase Storage; this migration sets row-level SELECT policies.

DROP POLICY IF EXISTS "Public read access business images" ON storage.objects;
CREATE POLICY "Public read access business images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'business-images');

DROP POLICY IF EXISTS "Public read access listing images" ON storage.objects;
CREATE POLICY "Public read access listing images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'listing-images');
