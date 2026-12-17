// Foto barang, foto saat dipinjam, dan foto saat dikembalikan (D21), serta batas durasi pinjam (D22).
// File disimpan di PHOTO_DIR; tabel ini hanya menyimpan metadata.

export async function up(knex) {
  await knex.raw(`
    CREATE TYPE photo_kind AS ENUM ('tool', 'borrow', 'return');

    CREATE TABLE photos (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kind photo_kind NOT NULL,
      tool_id UUID NOT NULL REFERENCES tools(id) ON DELETE RESTRICT,
      transaction_id UUID REFERENCES transactions(id) ON DELETE RESTRICT,
      mime VARCHAR(20) NOT NULL,
      size_bytes INT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_by UUID NOT NULL REFERENCES tool_masters(id) ON DELETE RESTRICT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT ck_photo_owner CHECK ((kind = 'tool') = (transaction_id IS NULL)),
      CONSTRAINT ck_photo_mime CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
      CONSTRAINT ck_photo_size CHECK (size_bytes > 0)
    );
    CREATE UNIQUE INDEX uq_photo_tool_active ON photos(tool_id) WHERE kind = 'tool' AND is_active;
    CREATE UNIQUE INDEX uq_photo_txn_kind ON photos(transaction_id, kind) WHERE transaction_id IS NOT NULL;
    CREATE INDEX idx_photo_tool ON photos(tool_id, created_at);

    -- Foto transaksi adalah bukti: tidak boleh diubah atau dihapus, sama seperti histori
    CREATE FUNCTION photos_protect_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.kind <> 'tool' THEN
        RAISE EXCEPTION 'Foto transaksi tidak dapat diubah atau dihapus';
      END IF;
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER trg_photos_protect BEFORE UPDATE OR DELETE ON photos
      FOR EACH ROW EXECUTE FUNCTION photos_protect_evidence();

    INSERT INTO system_settings (key, value, value_type, description)
      VALUES ('max_borrow_hours', '720', 'int', 'Batas terlama durasi pinjam yang boleh dipilih Tool Master (jam)')
      ON CONFLICT (key) DO NOTHING;
    UPDATE system_settings SET description = 'Durasi pinjam awal (jam), bisa diubah Tool Master saat peminjaman (BR-03)'
      WHERE key = 'borrow_duration_hours';
  `);
  const appRole = process.env.DB_APP_ROLE;
  if (appRole) await knex.raw(`GRANT SELECT, INSERT, UPDATE, DELETE ON photos TO ${knex.client.wrapIdentifier(appRole)}`);
}

export async function down(knex) {
  await knex.raw(`
    DELETE FROM system_settings WHERE key = 'max_borrow_hours';
    DROP TABLE IF EXISTS photos;
    DROP FUNCTION IF EXISTS photos_protect_evidence();
    DROP TYPE IF EXISTS photo_kind;
  `);
}
