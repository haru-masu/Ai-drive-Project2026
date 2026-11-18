-- AI質問アプリ：履歴テーブル
CREATE TABLE IF NOT EXISTS public.ai_qa_logs (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    prompt TEXT NOT NULL,
    response_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_qa_logs_prompt_check
        CHECK (char_length(btrim(prompt)) BETWEEN 1 AND 2000),

    CONSTRAINT ai_qa_logs_response_check
        CHECK (char_length(btrim(response_text)) > 0)
);

-- 最新履歴の取得用
CREATE INDEX IF NOT EXISTS ai_qa_logs_created_at_id_idx
    ON public.ai_qa_logs (created_at DESC, id DESC);

-- 列の確認
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'ai_qa_logs'
ORDER BY ordinal_position;