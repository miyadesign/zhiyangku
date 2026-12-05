CREATE TABLE IF NOT EXISTS garments (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    images TEXT[] NOT NULL DEFAULT '{}',
    size TEXT NOT NULL,
    categories TEXT[] NOT NULL DEFAULT '{}',
    pattern_ids INTEGER[] NOT NULL DEFAULT '{}',
    other_pattern_names TEXT[] NOT NULL DEFAULT '{}',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_value NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (unit_value >= 0),
    made_on DATE NOT NULL DEFAULT CURRENT_DATE,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS garments_pattern_ids_gin_idx
    ON garments USING GIN (pattern_ids);
CREATE INDEX IF NOT EXISTS garments_made_on_idx
    ON garments (made_on DESC, id DESC);

-- Shared audience tags used by both paper patterns and finished garments.
INSERT INTO tags (name, color, sort_order) VALUES
    ('女装', 'rose', 1),
    ('男装', 'blue', 2),
    ('女童', 'pink', 3),
    ('男童', 'sky', 4),
    ('婴童', 'amber', 5)
ON CONFLICT (name) DO NOTHING;
