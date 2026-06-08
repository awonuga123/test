-- =========================================================================
-- FULL DATABASE RESET & SEED SCRIPT
-- WARNING: This will delete all existing data in stores, orders, and chat_history
-- =========================================================================

-- 1. DROP EXISTING TABLES
DROP TABLE IF EXISTS public.stores CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.chat_history CASCADE;

-- 2. WIPE THE EXISTING MOCK USER FROM AUTH (if exists)
-- This deletes the user from auth.users (which cascades to auth.identities automatically)
DELETE FROM auth.users WHERE email = '0123456789@sme.gtbank.com';

-- =========================================================================
-- 3. RECREATE SCHEMA
-- =========================================================================

-- Create Stores Table
CREATE TABLE public.stores (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  merchant_id uuid REFERENCES auth.users NOT NULL,
  config jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(merchant_id)
);

ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own store" ON public.stores FOR SELECT USING (auth.uid() = merchant_id);
CREATE POLICY "Users can insert own store" ON public.stores FOR INSERT WITH CHECK (auth.uid() = merchant_id);
CREATE POLICY "Users can update own store" ON public.stores FOR UPDATE USING (auth.uid() = merchant_id);
CREATE POLICY "Public can view any store" ON public.stores FOR SELECT USING (true);


-- Create Orders Table
CREATE TABLE public.orders (
  id text PRIMARY KEY,
  merchant_id uuid NOT NULL REFERENCES auth.users,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  delivery_address text NOT NULL,
  items jsonb NOT NULL,
  total_amount numeric NOT NULL,
  status text DEFAULT 'pending' NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own orders" ON public.orders FOR SELECT USING (auth.uid() = merchant_id);
CREATE POLICY "Public can insert orders" ON public.orders FOR INSERT WITH CHECK (true);


-- Create Chat History Table
CREATE TABLE public.chat_history (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  merchant_id uuid REFERENCES auth.users NOT NULL,
  messages jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(merchant_id)
);

ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own chat" ON public.chat_history FOR SELECT USING (auth.uid() = merchant_id);
CREATE POLICY "Users can insert own chat" ON public.chat_history FOR INSERT WITH CHECK (auth.uid() = merchant_id);
CREATE POLICY "Users can update own chat" ON public.chat_history FOR UPDATE USING (auth.uid() = merchant_id);


-- =========================================================================
-- 4. SEED THE MOCK SME USER INTO SUPABASE AUTH
-- =========================================================================
DO $$
DECLARE
  new_user_id UUID := gen_random_uuid();
  mock_email TEXT := '0123456789@sme.gtbank.com';
  mock_password TEXT := 'Kafayat@1';
BEGIN
  -- Insert the user into auth.users
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    new_user_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    mock_email,
    crypt(mock_password, gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  -- Insert the identity into auth.identities
  INSERT INTO auth.identities (
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at,
    id
  )
  VALUES (
    new_user_id::text,
    new_user_id,
    format('{"sub": "%s", "email": "%s"}', new_user_id::text, mock_email)::jsonb,
    'email',
    now(),
    now(),
    now(),
    gen_random_uuid()
  );

END $$;
