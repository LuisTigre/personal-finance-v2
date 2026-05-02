CREATE TABLE IF NOT EXISTS tags (
    id             VARCHAR(80)  NOT NULL PRIMARY KEY,
    environment_id UUID         NOT NULL REFERENCES environments (id) ON DELETE CASCADE,
    label          VARCHAR(120) NOT NULL,
    color_class    VARCHAR(255),
    dot_color      VARCHAR(255),
    hex            VARCHAR(16),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_tags_env_id ON tags (environment_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tags_env_label_ci ON tags (environment_id, LOWER(label));
