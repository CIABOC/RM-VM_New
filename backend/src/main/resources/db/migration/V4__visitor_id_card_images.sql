-- Optional photos of the front and back of the visitor's identity card, captured at registration.
-- Kept in PostgreSQL with the visit they belong to. At most one image per side per visit.
CREATE TABLE visitor_id_card_image (
    id            BIGSERIAL    PRIMARY KEY,
    visitor_id    BIGINT       NOT NULL REFERENCES visitor (id) ON DELETE RESTRICT,
    side          VARCHAR(5)   NOT NULL CHECK (side IN ('FRONT', 'BACK')),
    content_type  VARCHAR(30)  NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    size_bytes    INTEGER      NOT NULL CHECK (size_bytes BETWEEN 1 AND 3145728),
    image_data    BYTEA        NOT NULL,
    uploaded_at   TIMESTAMPTZ  NOT NULL,
    uploaded_by   BIGINT       NOT NULL REFERENCES app_user (id),
    CONSTRAINT ux_visitor_id_card_side UNIQUE (visitor_id, side)
);
