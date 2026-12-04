-- Draft launch safeguard: 10 AI attempts per signed-in account per hour,
-- shared across both customer AI functions. Adjust after product policy review.
CREATE TABLE public.ai_request_windows (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 0)
);
ALTER TABLE public.ai_request_windows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_request_windows FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.consume_ai_request() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  allowed boolean;
  current_time timestamptz := clock_timestamp();
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.ai_request_windows AS w (user_id, window_started_at, request_count)
  VALUES (caller, current_time, 1)
  ON CONFLICT (user_id) DO UPDATE SET
    window_started_at = CASE WHEN w.window_started_at <= current_time - interval '1 hour' THEN current_time ELSE w.window_started_at END,
    request_count = CASE WHEN w.window_started_at <= current_time - interval '1 hour' THEN 1 ELSE w.request_count + 1 END
  WHERE w.window_started_at <= current_time - interval '1 hour' OR w.request_count < 10
  RETURNING true INTO allowed;
  RETURN COALESCE(allowed, false);
END;
$$;
REVOKE ALL ON FUNCTION public.consume_ai_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_request() TO authenticated;
