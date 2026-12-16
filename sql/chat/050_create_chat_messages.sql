-- 検証用NeonのブランチとDBを確認後、初回のみ全体を実行する。
BEGIN;
CREATE TABLE public.chat_rooms (
  room_id text PRIMARY KEY CHECK (length(btrim(room_id)) > 0)
);
INSERT INTO public.chat_rooms (room_id) VALUES ('main');

CREATE TABLE public.chat_seats (
  room_id text NOT NULL REFERENCES public.chat_rooms(room_id),
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 5),
  participant_id uuid NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (room_id, slot)
);

CREATE TABLE public.chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id text NOT NULL REFERENCES public.chat_rooms(room_id),
  name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 20),
  comment text NOT NULL CHECK (comment = btrim(comment) AND char_length(comment) BETWEEN 1 AND 500),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX chat_history_idx ON public.chat_messages (room_id, created_at DESC, id DESC);
CREATE INDEX chat_sync_idx ON public.chat_messages (room_id, id);
COMMIT;

SELECT room_id, (SELECT count(*) FROM public.chat_seats) AS seats,
       (SELECT count(*) FROM public.chat_messages) AS messages
FROM public.chat_rooms WHERE room_id = 'main';
