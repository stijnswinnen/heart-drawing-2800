// Stores a heart drawing for a visitor who is not signed in.
// Browsers can no longer write to the "hearts" bucket anonymously: this function
// checks the submission and stores the file and its drawing row on their behalf.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const MAX_BYTES = 5 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const fieldsSchema = z.object({ profileId: z.string().uuid() });

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return json({ error: 'Expected multipart form data' }, 400);
    }

    const parsed = fieldsSchema.safeParse({ profileId: form.get('profileId') });
    if (!parsed.success) {
      return json({ error: 'Invalid input', fields: parsed.error.flatten().fieldErrors }, 400);
    }

    const file = form.get('file');
    if (!(file instanceof File)) return json({ error: 'Missing file' }, 400);
    if (file.size === 0 || file.size > MAX_BYTES) return json({ error: 'Invalid file size' }, 400);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
      return json({ error: 'File must be a PNG image' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Same rule the drawings table applies to anonymous submissions: only a
    // profile without an account that has not been verified yet may receive one.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, user_id, email_verified')
      .eq('id', parsed.data.profileId)
      .maybeSingle();

    if (profileError) {
      console.error('Profile lookup failed:', profileError.message);
      return json({ error: 'Could not store drawing' }, 500);
    }
    if (!profile || profile.user_id !== null || profile.email_verified === true) {
      return json({ error: 'Sign-in required', code: 'EMAIL_VERIFIED_LOGIN_REQUIRED' }, 403);
    }

    const fileName = `anon_${crypto.randomUUID()}.png`;
    const { error: uploadError } = await supabase.storage
      .from('hearts')
      .upload(fileName, bytes, { contentType: 'image/png', cacheControl: '3600', upsert: false });

    if (uploadError) {
      console.error('Upload failed:', uploadError.message);
      return json({ error: 'Could not store drawing' }, 500);
    }

    const { error: insertError } = await supabase.from('drawings').insert({
      user_id: null,
      heart_user_id: profile.id,
      image_path: fileName,
      status: 'new',
    });

    if (insertError) {
      console.error('Drawing insert failed:', insertError.message);
      await supabase.storage.from('hearts').remove([fileName]);
      return json({ error: 'Could not store drawing' }, 500);
    }

    return json({ fileName }, 200);
  } catch (error) {
    console.error('Unexpected error:', error);
    return json({ error: 'Could not store drawing' }, 500);
  }
});
