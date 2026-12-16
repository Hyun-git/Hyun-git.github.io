-- Run only on a PostgreSQL instance that provides the pgvector extension.
-- This migration is idempotent and is not executed by either API process.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS personal_chat_knowledge (
  id text PRIMARY KEY,
  title text NOT NULL,
  url text NOT NULL,
  locator text NOT NULL,
  summary text NOT NULL,
  content text NOT NULL,
  individual_contribution text,
  keywords text[] NOT NULL DEFAULT '{}',
  embedding vector(1536) NOT NULL,
  embedding_model text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
