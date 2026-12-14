// Skema awal sesuai Phase 3 Bab 4.3 (12 tabel) + tabel session (connect-pg-simple).
// Constraint dan index mengikuti Bab 4.4.

export async function up(knex) {
  await knex.raw(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    CREATE TYPE tool_condition AS ENUM ('good', 'fair', 'damaged');
    CREATE TYPE tool_status AS ENUM ('available', 'pending_authorization', 'borrowed', 'overdue', 'lost', 'maintenance');
    CREATE TYPE account_status AS ENUM ('active', 'inactive', 'suspended');
    CREATE TYPE qr_type AS ENUM ('tool', 'user', 'tool_master');
    CREATE TYPE txn_status AS ENUM ('pending', 'borrowed', 'overdue', 'returned', 'returned_damaged', 'lost_open', 'lost_closed', 'cancelled');
    CREATE TYPE return_condition AS ENUM ('good', 'damaged');
    CREATE TYPE notification_type AS ENUM ('overdue', 'lost', 'borrow', 'return', 'system');
    CREATE TYPE notification_channel AS ENUM ('in_app', 'email', 'whatsapp');
    CREATE TYPE target_role AS ENUM ('admin', 'tool_master', 'all');
    CREATE TYPE delivery_status AS ENUM ('pending', 'sent', 'failed');
    CREATE TYPE lost_status AS ENUM ('open', 'closed');
    CREATE TYPE slot_decision AS ENUM ('pending', 'released', 'retained');
    CREATE TYPE replacement_status AS ENUM ('pending', 'approved', 'rejected', 'purchased', 'received');

    CREATE TABLE roles (
      id SMALLINT PRIMARY KEY,
      name VARCHAR(30) NOT NULL UNIQUE,
      description VARCHAR(200)
    );

    CREATE TABLE tool_masters (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      role_id SMALLINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
      username VARCHAR(50) NOT NULL UNIQUE,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(120) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      failed_attempts SMALLINT NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL UNIQUE,
      description TEXT,
      is_active BOOLEAN NOT NULL DEFAULT true
    );

    CREATE SEQUENCE tool_code_seq START 1;
    CREATE SEQUENCE user_code_seq START 1;
    CREATE SEQUENCE txn_code_seq START 1;

    CREATE TABLE tools (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tool_code VARCHAR(20) NOT NULL UNIQUE,
      name VARCHAR(120) NOT NULL,
      category_id INT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      description TEXT,
      brand VARCHAR(80),
      model VARCHAR(80),
      serial_number VARCHAR(80),
      condition tool_condition NOT NULL DEFAULT 'good',
      current_status tool_status NOT NULL DEFAULT 'available',
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_by UUID NOT NULL REFERENCES tool_masters(id) ON DELETE RESTRICT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX uq_tools_serial ON tools(serial_number) WHERE serial_number IS NOT NULL;
    CREATE INDEX idx_tools_status ON tools(current_status);
    CREATE INDEX idx_tools_category ON tools(category_id);

    CREATE TABLE users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_code VARCHAR(20) NOT NULL UNIQUE,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(120) NOT NULL UNIQUE,
      phone VARCHAR(20),
      department VARCHAR(80) NOT NULL,
      position VARCHAR(80),
      account_status account_status NOT NULL DEFAULT 'active',
      registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE qr_codes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      qr_token VARCHAR(64) NOT NULL UNIQUE,
      qr_type qr_type NOT NULL,
      tool_id UUID REFERENCES tools(id) ON DELETE RESTRICT,
      user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
      tool_master_id UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      is_active BOOLEAN NOT NULL DEFAULT true,
      generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deactivated_at TIMESTAMPTZ,
      CONSTRAINT ck_qr_owner CHECK (
        (qr_type = 'tool' AND tool_id IS NOT NULL AND user_id IS NULL AND tool_master_id IS NULL) OR
        (qr_type = 'user' AND user_id IS NOT NULL AND tool_id IS NULL AND tool_master_id IS NULL) OR
        (qr_type = 'tool_master' AND tool_master_id IS NOT NULL AND tool_id IS NULL AND user_id IS NULL)
      )
    );
    CREATE UNIQUE INDEX uq_qr_active_tool ON qr_codes(tool_id) WHERE is_active AND tool_id IS NOT NULL;
    CREATE UNIQUE INDEX uq_qr_active_user ON qr_codes(user_id) WHERE is_active AND user_id IS NOT NULL;
    CREATE UNIQUE INDEX uq_qr_active_tm ON qr_codes(tool_master_id) WHERE is_active AND tool_master_id IS NOT NULL;

    CREATE TABLE transactions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      txn_code VARCHAR(24) NOT NULL UNIQUE,
      tool_id UUID NOT NULL REFERENCES tools(id) ON DELETE RESTRICT,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      authorized_by UUID NOT NULL REFERENCES tool_masters(id) ON DELETE RESTRICT,
      returned_to UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      status txn_status NOT NULL,
      pending_expires_at TIMESTAMPTZ,
      borrowed_at TIMESTAMPTZ,
      due_at TIMESTAMPTZ,
      returned_at TIMESTAMPTZ,
      overdue_minutes INT NOT NULL DEFAULT 0,
      return_condition return_condition,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT ck_txn_due CHECK (due_at IS NULL OR borrowed_at IS NULL OR due_at > borrowed_at),
      CONSTRAINT ck_txn_overdue_min CHECK (overdue_minutes >= 0)
    );
    CREATE UNIQUE INDEX uq_txn_active_tool ON transactions(tool_id)
      WHERE status IN ('pending', 'borrowed', 'overdue', 'lost_open');
    CREATE INDEX idx_txn_user_status ON transactions(user_id, status);
    CREATE INDEX idx_txn_status_due ON transactions(status, due_at);
    CREATE INDEX idx_txn_borrowed_at ON transactions(borrowed_at);

    CREATE TABLE notifications (
      id BIGSERIAL PRIMARY KEY,
      type notification_type NOT NULL,
      channel notification_channel NOT NULL,
      title VARCHAR(150) NOT NULL,
      message TEXT NOT NULL,
      transaction_id UUID REFERENCES transactions(id) ON DELETE RESTRICT,
      tool_id UUID REFERENCES tools(id) ON DELETE RESTRICT,
      target_role target_role,
      recipient VARCHAR(150),
      delivery_status delivery_status NOT NULL DEFAULT 'pending',
      retry_count SMALLINT NOT NULL DEFAULT 0,
      is_read BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      sent_at TIMESTAMPTZ
    );
    CREATE INDEX idx_notif_delivery ON notifications(delivery_status, created_at);

    CREATE TABLE lost_reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tool_id UUID NOT NULL REFERENCES tools(id) ON DELETE RESTRICT,
      transaction_id UUID REFERENCES transactions(id) ON DELETE RESTRICT,
      last_borrower_id UUID REFERENCES users(id) ON DELETE RESTRICT,
      reported_by UUID NOT NULL REFERENCES tool_masters(id) ON DELETE RESTRICT,
      lost_at TIMESTAMPTZ NOT NULL,
      description TEXT NOT NULL,
      status lost_status NOT NULL DEFAULT 'open',
      slot_decision slot_decision NOT NULL DEFAULT 'pending',
      decided_by UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      decided_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE replacement_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      lost_report_id UUID NOT NULL UNIQUE REFERENCES lost_reports(id) ON DELETE RESTRICT,
      requested_by UUID NOT NULL REFERENCES tool_masters(id) ON DELETE RESTRICT,
      status replacement_status NOT NULL DEFAULT 'pending',
      email_status delivery_status NOT NULL DEFAULT 'pending',
      email_sent_at TIMESTAMPTZ,
      purchase_notes TEXT,
      updated_by UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE audit_logs (
      id BIGSERIAL PRIMARY KEY,
      actor_id UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      actor_role VARCHAR(20) NOT NULL,
      action VARCHAR(60) NOT NULL,
      entity_type VARCHAR(40) NOT NULL,
      entity_id VARCHAR(40),
      old_value JSONB,
      new_value JSONB,
      ip_address INET,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_audit_created ON audit_logs(created_at);
    CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);

    CREATE TABLE system_settings (
      key VARCHAR(60) PRIMARY KEY,
      value VARCHAR(500) NOT NULL,
      value_type VARCHAR(10) NOT NULL,
      description VARCHAR(200),
      updated_by UUID REFERENCES tool_masters(id) ON DELETE RESTRICT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    -- Tabel sesi connect-pg-simple
    CREATE TABLE session (
      sid VARCHAR NOT NULL COLLATE "default" PRIMARY KEY,
      sess JSON NOT NULL,
      expire TIMESTAMP(6) NOT NULL
    );
    CREATE INDEX idx_session_expire ON session(expire);
  `);

  const appRole = process.env.DB_APP_ROLE;
  if (appRole) {
    const role = knex.client.wrapIdentifier(appRole);
    await knex.raw(`
      GRANT USAGE ON SCHEMA public TO ${role};
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role};
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${role};
      REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM ${role};
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON knex_migrations, knex_migrations_lock FROM ${role};
    `);
  }
}

export async function down(knex) {
  await knex.raw(`
    DROP TABLE IF EXISTS session, system_settings, audit_logs, replacement_requests, lost_reports,
      notifications, transactions, qr_codes, users, tools, categories, tool_masters, roles CASCADE;
    DROP SEQUENCE IF EXISTS tool_code_seq, user_code_seq, txn_code_seq;
    DROP TYPE IF EXISTS tool_condition, tool_status, account_status, qr_type, txn_status, return_condition,
      notification_type, notification_channel, target_role, delivery_status, lost_status, slot_decision,
      replacement_status;
  `);
}
