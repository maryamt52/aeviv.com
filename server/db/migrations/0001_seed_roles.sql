-- Custom SQL migration file, put your code below! --
-- Seed the fixed role lookup table. Idempotent so re-running migrations
-- (e.g. against a fresh preview database) never fails or duplicates rows.
INSERT INTO roles (name) VALUES ('client') ON CONFLICT (name) DO NOTHING;
INSERT INTO roles (name) VALUES ('coach') ON CONFLICT (name) DO NOTHING;
INSERT INTO roles (name) VALUES ('admin') ON CONFLICT (name) DO NOTHING;