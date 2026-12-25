// Put your Supabase project values here (Project Settings > API). ANON key only, never service_role.
const SUPABASE_URL = 'https://wcuhszfncvlvweifvufr.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_b28J2hbv_eJSl1ALJ73wrQ_3LsBvr0L';

if (SUPABASE_URL.includes('YOUR-PROJECT') || SUPABASE_ANON_KEY.includes('YOUR-ANON')) {
  console.warn('Ilma Quiz: set SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js');
}
window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);