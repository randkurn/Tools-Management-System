// Arsip bulanan dan penghapusan foto lama (D23). Baris foto tetap ada; yang dihapus hanya filenya.

export async function up(knex) {
  await knex.raw(`
    ALTER TABLE photos ADD COLUMN archived_in VARCHAR(60), ADD COLUMN purged_at TIMESTAMPTZ;
    ALTER TABLE photos ADD CONSTRAINT ck_photo_purge CHECK (purged_at IS NULL OR archived_in IS NOT NULL);
    CREATE INDEX idx_photo_archive ON photos(created_at) WHERE purged_at IS NULL;

    -- Foto transaksi tetap terkunci, kecuali penanda arsip dan penghapusan file
    CREATE OR REPLACE FUNCTION photos_protect_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        IF OLD.kind <> 'tool' THEN RAISE EXCEPTION 'Foto transaksi tidak dapat diubah atau dihapus'; END IF;
        RETURN OLD;
      END IF;
      IF OLD.kind <> 'tool' AND (
        (to_jsonb(NEW) - 'archived_in' - 'purged_at') IS DISTINCT FROM (to_jsonb(OLD) - 'archived_in' - 'purged_at')
        OR (OLD.archived_in IS NOT NULL AND NEW.archived_in IS DISTINCT FROM OLD.archived_in)
        OR (OLD.purged_at IS NOT NULL AND NEW.purged_at IS DISTINCT FROM OLD.purged_at)
      ) THEN
        RAISE EXCEPTION 'Foto transaksi tidak dapat diubah atau dihapus';
      END IF;
      RETURN NEW;
    END $$;

    INSERT INTO system_settings (key, value, value_type, description)
      VALUES ('photo_retention_months', '6', 'int', 'Foto lebih lama dari ini dihapus dari server setelah masuk arsip bulanan. 0 = tidak pernah dihapus')
      ON CONFLICT (key) DO NOTHING;
  `);
}

export async function down(knex) {
  await knex.raw(`
    DELETE FROM system_settings WHERE key = 'photo_retention_months';
    CREATE OR REPLACE FUNCTION photos_protect_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.kind <> 'tool' THEN RAISE EXCEPTION 'Foto transaksi tidak dapat diubah atau dihapus'; END IF;
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END $$;
    DROP INDEX IF EXISTS idx_photo_archive;
    ALTER TABLE photos DROP CONSTRAINT IF EXISTS ck_photo_purge;
    ALTER TABLE photos DROP COLUMN IF EXISTS archived_in, DROP COLUMN IF EXISTS purged_at;
  `);
}
