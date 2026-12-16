BEGIN;

CREATE TABLE public.ai_conversations (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 50),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ai_conversation_turns (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id integer NOT NULL REFERENCES public.ai_conversations (id),
    prompt text NOT NULL CHECK (char_length(btrim(prompt)) BETWEEN 1 AND 2000),
    response_text text NOT NULL CHECK (char_length(btrim(response_text)) > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 選択した会話の最新20往復（画面用）または5往復（Gemini用）を取得する。
CREATE INDEX ai_conversation_turns_conversation_id_id_idx
    ON public.ai_conversation_turns (conversation_id, id DESC);

COMMIT;