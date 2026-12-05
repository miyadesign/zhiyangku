CREATE TABLE IF NOT EXISTS gallery_favorites (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    pattern_ids INTEGER[] NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO gallery_favorites (id, pattern_ids)
VALUES (1, '{}')
ON CONFLICT (id) DO NOTHING;
