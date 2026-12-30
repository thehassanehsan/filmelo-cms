const { Pool, types } = require('pg');

// Send calendar dates as plain 'YYYY-MM-DD' so a server or browser time zone can't move them
types.setTypeParser(1082, (value) => value);

if (!process.env.DATABASE_URL) {
  console.error('❌ FATAL: DATABASE_URL not set.');
  process.exit(1);
}

let connectionString = process.env.DATABASE_URL.trim();
if (!connectionString.includes('sslmode=')) {
  connectionString += (connectionString.includes('?') ? '&' : '?') + 'sslmode=require';
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

const testConnection = async (retries = 5, delay = 3000) => {
  for (let i = 1; i <= retries; i++) {
    try {
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      console.log('✅ Database connection verified');
      return true;
    } catch (err) {
      console.error(`❌ DB attempt ${i}/${retries}: ${err.message}`);
      if (i < retries) await new Promise(r => setTimeout(r, delay));
    }
  }
  console.error('❌ FATAL: Cannot connect to database.'); process.exit(1);
};

const initDB = async () => {
  await testConnection();
  const client = await pool.connect();
  try {
    const tables = [
      { name: 'users', sql: `CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL CHECK (role IN ('admin','professional','client')),
          backup_email VARCHAR(255),
          avatar_initials VARCHAR(5),
          is_active BOOLEAN DEFAULT true,
          reset_token VARCHAR(255),
          reset_token_expires TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'clients', sql: `CREATE TABLE IF NOT EXISTS clients (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          company_name VARCHAR(255) NOT NULL,
          contact_name VARCHAR(255),
          email VARCHAR(255),
          phone VARCHAR(50),
          industry VARCHAR(100),
          location VARCHAR(255),
          status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active','inactive','prospect')),
          notes TEXT,
          color VARCHAR(20) DEFAULT '#0D4F55',
          logo_url VARCHAR(500),
          allowed_message_user_ids UUID[],
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'projects', sql: `CREATE TABLE IF NOT EXISTS projects (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title VARCHAR(255) NOT NULL,
          description TEXT,
          notes TEXT,
          client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
          status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active','completed','paused','cancelled')),
          priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
          start_date DATE,
          due_date DATE,
          budget NUMERIC(12,2),
          spent NUMERIC(12,2) DEFAULT 0,
          drive_link VARCHAR(500),
          tags TEXT[],
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'project_members', sql: `CREATE TABLE IF NOT EXISTS project_members (
          project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          role VARCHAR(50) DEFAULT 'member',
          PRIMARY KEY (project_id, user_id)
        );` },
      { name: 'tasks', sql: `CREATE TABLE IF NOT EXISTS tasks (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title VARCHAR(255) NOT NULL,
          description TEXT,
          notes TEXT,
          project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
          assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          status VARCHAR(50) DEFAULT 'todo' CHECK (status IN ('todo','in_progress','review','done')),
          priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
          due_date DATE,
          completed_at TIMESTAMPTZ,
          monetary_value NUMERIC(12,2) DEFAULT 0,
          tags TEXT[],
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'task_comments', sql: `CREATE TABLE IF NOT EXISTS task_comments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'reports', sql: `CREATE TABLE IF NOT EXISTS reports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL CHECK (type IN ('monthly','weekly','campaign','custom')),
          client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
          project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
          content JSONB DEFAULT '{}',
          summary TEXT,
          period_start DATE,
          period_end DATE,
          drive_link VARCHAR(500),
          status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft','published')),
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'invoices', sql: `CREATE TABLE IF NOT EXISTS invoices (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          invoice_number VARCHAR(50) UNIQUE NOT NULL,
          client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
          project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
          amount NUMERIC(12,2) NOT NULL,
          status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending','paid','overdue','cancelled')),
          issued_date DATE DEFAULT CURRENT_DATE,
          due_date DATE,
          paid_date DATE,
          notes TEXT,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'activity_log', sql: `CREATE TABLE IF NOT EXISTS activity_log (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          action VARCHAR(100) NOT NULL,
          entity_type VARCHAR(50),
          entity_id UUID,
          details JSONB,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'notifications', sql: `CREATE TABLE IF NOT EXISTS notifications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          message TEXT,
          type VARCHAR(50) DEFAULT 'info',
          is_read BOOLEAN DEFAULT false,
          is_cleared BOOLEAN DEFAULT false,
          link VARCHAR(255),
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'deliverables', sql: `CREATE TABLE IF NOT EXISTS deliverables (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title VARCHAR(255) NOT NULL,
          client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
          project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
          video_link VARCHAR(500),
          status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft','revision','final')),
          revision_number INTEGER DEFAULT 1,
          description TEXT,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'deliverable_remarks', sql: `CREATE TABLE IF NOT EXISTS deliverable_remarks (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          deliverable_id UUID REFERENCES deliverables(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'messages', sql: `CREATE TABLE IF NOT EXISTS messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
          receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
          content TEXT NOT NULL,
          original_content TEXT,
          is_read BOOLEAN DEFAULT false,
          is_edited BOOLEAN DEFAULT false,
          is_deleted BOOLEAN DEFAULT false,
          forwarded_from UUID REFERENCES messages(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'team_chat', sql: `CREATE TABLE IF NOT EXISTS team_chat (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
          room VARCHAR(50) DEFAULT 'all',
          content TEXT NOT NULL,
          original_content TEXT,
          is_edited BOOLEAN DEFAULT false,
          is_deleted BOOLEAN DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'drive_settings', sql: `CREATE TABLE IF NOT EXISTS drive_settings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID,
          folder_link VARCHAR(500),
          label VARCHAR(255),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'daily_reports', sql: `CREATE TABLE IF NOT EXISTS daily_reports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          report_date DATE DEFAULT CURRENT_DATE,
          tasks_completed TEXT,
          projects_worked TEXT,
          drive_links TEXT,
          notes TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'sales_pipeline', sql: `CREATE TABLE IF NOT EXISTS sales_pipeline (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          company_name VARCHAR(255) NOT NULL,
          contact_name VARCHAR(255),
          contact_email VARCHAR(255),
          contact_phone VARCHAR(50),
          stage VARCHAR(50) DEFAULT 'prospect' CHECK (stage IN ('prospect','pitching','in_process','negotiation','closing','won','lost')),
          package VARCHAR(255),
          value NUMERIC(12,2),
          assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
          deadline DATE,
          notes TEXT,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'accounting', sql: `CREATE TABLE IF NOT EXISTS accounting (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          type VARCHAR(20) NOT NULL CHECK (type IN ('income','expense')),
          category VARCHAR(100),
          amount NUMERIC(12,2) NOT NULL,
          description TEXT,
          reference VARCHAR(255),
          entry_date DATE DEFAULT CURRENT_DATE,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      // a brand is a client, a brand ORION knows, or both
      { name: 'brands', sql: `CREATE TABLE IF NOT EXISTS brands (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          client_id UUID UNIQUE REFERENCES clients(id) ON DELETE SET NULL,
          orion_key VARCHAR(60) UNIQUE,
          posting_days INTEGER[] NOT NULL DEFAULT '{2,5}',
          orion JSONB,
          orion_at TIMESTAMPTZ,
          is_active BOOLEAN NOT NULL DEFAULT true,
          is_hidden BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      // only days someone touched; untouched posting days are worked out from posting_days
      { name: 'posting', sql: `CREATE TABLE IF NOT EXISTS posting (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
          post_date DATE NOT NULL,
          status VARCHAR(12) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','skipped')),
          title VARCHAR(255),
          note TEXT,
          post_url VARCHAR(500),
          checks JSONB NOT NULL DEFAULT '{}',
          updated_at TIMESTAMPTZ DEFAULT NOW(),
          UNIQUE (brand_id, post_date)
        );` },
      // the library of everything that has been posted, kept for good
      { name: 'posts', sql: `CREATE TABLE IF NOT EXISTS posts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
          orion_id VARCHAR(160) NOT NULL,
          posted_on DATE NOT NULL,
          posted_at TIMESTAMPTZ NOT NULL,
          platform VARCHAR(20) NOT NULL DEFAULT 'instagram',
          type VARCHAR(20) NOT NULL DEFAULT 'Post',
          caption TEXT NOT NULL DEFAULT '',
          url TEXT,
          picture TEXT,
          stats JSONB NOT NULL DEFAULT '{}',
          updated_at TIMESTAMPTZ DEFAULT NOW(),
          UNIQUE (brand_id, orion_id)
        ); CREATE INDEX IF NOT EXISTS posts_month ON posts (posted_on DESC, brand_id);` },
      // which businesses a team member works on, chosen by an admin
      { name: 'client_people', sql: `CREATE TABLE IF NOT EXISTS client_people (
          client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          PRIMARY KEY (client_id, user_id)
        );` },
      // the team's board. A card that holds videos is a project: its name, date and progress live there, its videos are tasks.
      // said is what Trello said last time, so a change made here stays until Trello itself changes
      { name: 'cards', sql: `CREATE TABLE IF NOT EXISTS cards (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
          list_name VARCHAR(120),
          project_id UUID UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
          orion_url VARCHAR(300) UNIQUE,
          title VARCHAR(255) NOT NULL,
          notes TEXT,
          due_date DATE,
          stage VARCHAR(12) NOT NULL DEFAULT 'todo' CHECK (stage IN ('todo','in_progress','review','done')),
          flag VARCHAR(12),
          color VARCHAR(7),
          labels JSONB NOT NULL DEFAULT '[]',
          people UUID[] NOT NULL DEFAULT '{}',
          pos INTEGER NOT NULL DEFAULT 0,
          said JSONB NOT NULL DEFAULT '{}',
          moved BOOLEAN NOT NULL DEFAULT false,
          gone BOOLEAN NOT NULL DEFAULT false,
          touched_at TIMESTAMPTZ,
          archived_at TIMESTAMPTZ,
          created_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        ); CREATE INDEX IF NOT EXISTS cards_brand ON cards (brand_id);` },
      { name: 'card_checks', sql: `CREATE TABLE IF NOT EXISTS card_checks (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
          list VARCHAR(80) NOT NULL DEFAULT 'Checklist',
          text VARCHAR(300) NOT NULL,
          done BOOLEAN NOT NULL DEFAULT false,
          done_by UUID REFERENCES users(id) ON DELETE SET NULL,
          orion_item TEXT,
          orion_last BOOLEAN,
          created_at TIMESTAMPTZ DEFAULT clock_timestamp()
        ); CREATE INDEX IF NOT EXISTS checks_card ON card_checks (card_id);` },
      { name: 'card_notes', sql: `CREATE TABLE IF NOT EXISTS card_notes (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        ); CREATE INDEX IF NOT EXISTS notes_card ON card_notes (card_id);` },
      { name: 'push_subs', sql: `CREATE TABLE IF NOT EXISTS push_subs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          endpoint TEXT NOT NULL UNIQUE,
          p256dh TEXT NOT NULL,
          auth TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );` },
      { name: 'app_settings', sql: `CREATE TABLE IF NOT EXISTS app_settings (
          key VARCHAR(60) PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );` },
    ];

    for (const t of tables) {
      try { await client.query(t.sql); console.log(`  ✓ ${t.name}`); }
      catch (err) { console.error(`  ✗ ${t.name}: ${err.message}`); throw err; }
    }

    // Alter existing tables to add missing columns safely
    const alters = [
      // daily_reports - ensure user_id exists (old tables may not have it)
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS user_id UUID`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS tasks_completed TEXT`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS projects_worked TEXT`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS drive_links TEXT`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS report_date DATE DEFAULT CURRENT_DATE`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS notes TEXT`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW()`,
      `ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()`,
      `DO $$ DECLARE c record; BEGIN FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='daily_reports' AND is_nullable='NO' AND column_default IS NULL AND column_name<>'id' LOOP EXECUTE format('ALTER TABLE daily_reports ALTER COLUMN %I DROP NOT NULL',c.column_name); END LOOP; END $$`,
      // days written before the date was kept get the day they were written, not the day of the upgrade
      `UPDATE daily_reports SET report_date=created_at::date WHERE user_id IS NULL AND report_date>created_at::date`,
      // reports - the first version of this table had fewer columns
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS title VARCHAR(255)`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'monthly'`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS client_id UUID`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS project_id UUID`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS content JSONB DEFAULT '{}'`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS summary TEXT`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS period_start DATE`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS period_end DATE`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS drive_link VARCHAR(500)`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'draft'`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS created_by UUID`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW()`,
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()`,
      `DO $$ DECLARE c record; BEGIN FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='reports' AND is_nullable='NO' AND column_default IS NULL AND column_name<>'id' LOOP EXECUTE format('ALTER TABLE reports ALTER COLUMN %I DROP NOT NULL',c.column_name); END LOOP; END $$`,
      // drive_settings - old tables used drive_link, new use folder_link
      `ALTER TABLE drive_settings ADD COLUMN IF NOT EXISTS folder_link VARCHAR(500)`,
      `ALTER TABLE drive_settings ADD COLUMN IF NOT EXISTS label VARCHAR(255)`,
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS color VARCHAR(20) DEFAULT '#0D4F55'`,
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500)`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS notes TEXT`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS monetary_value NUMERIC(12,2) DEFAULT 0`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ`,
      // the day someone plans to work on a task; separate from due_date, which sets pay
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS planned_for DATE`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS notes TEXT`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS tags TEXT[]`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_edited BOOLEAN DEFAULT false`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS original_content TEXT`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS forwarded_from UUID`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()`,
      `ALTER TABLE team_chat ADD COLUMN IF NOT EXISTS room VARCHAR(50) DEFAULT 'all'`,
      `ALTER TABLE team_chat ADD COLUMN IF NOT EXISTS is_edited BOOLEAN DEFAULT false`,
      `ALTER TABLE team_chat ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false`,
      `ALTER TABLE team_chat ADD COLUMN IF NOT EXISTS original_content TEXT`,
      `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_cleared BOOLEAN DEFAULT false`,
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS allowed_message_user_ids UUID[]`,
      // super admin and private items
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_super BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS pending BOOLEAN NOT NULL DEFAULT false`,
      `CREATE UNIQUE INDEX IF NOT EXISTS one_super ON users (is_super) WHERE is_super`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE sales_pipeline ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE activity_log ADD COLUMN IF NOT EXISTS visibility VARCHAR(12) NOT NULL DEFAULT 'all'`,
      // put away, not deleted: gone from everyday pages, still counted in money and pay
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ`,
      // projects and tasks that come from Trello through ORION; *_last is what Trello said last time
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_card VARCHAR(300)`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_last VARCHAR(12)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS one_orion_card ON projects (orion_card) WHERE orion_card IS NOT NULL`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS orion_item TEXT`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS orion_last VARCHAR(12)`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS orion_pos INTEGER`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_title VARCHAR(255)`,
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_due DATE`,
      // videos deleted here, so Trello doesn't bring them back
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_gone TEXT[] NOT NULL DEFAULT '{}'`,
      // what an admin typed for a brand; it wins over what ORION says
      `ALTER TABLE brands ADD COLUMN IF NOT EXISTS own JSONB NOT NULL DEFAULT '{}'`,
      // what someone usually gets for one task; empty when they have no set rate
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS flat_rate NUMERIC(12,2)`,
      `ALTER TABLE messages ADD COLUMN IF NOT EXISTS hearts UUID[] NOT NULL DEFAULT '{}'`,
      `ALTER TABLE team_chat ADD COLUMN IF NOT EXISTS hearts UUID[] NOT NULL DEFAULT '{}'`,
      // Work done: what was made for a client. The files stay on Google Drive.
      `ALTER TABLE clients ADD COLUMN IF NOT EXISTS work_on BOOLEAN NOT NULL DEFAULT false`,
      `CREATE TABLE IF NOT EXISTS work_topics (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE, key VARCHAR(120) NOT NULL, title VARCHAR(200) NOT NULL, area VARCHAR(60) NOT NULL DEFAULT 'Other', day DATE, note TEXT, points TEXT[] NOT NULL DEFAULT '{}', links TEXT[] NOT NULL DEFAULT '{}', folder VARCHAR(80), shown BOOLEAN NOT NULL DEFAULT false, edited BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE (client_id,key))`,
      `CREATE TABLE IF NOT EXISTS work_files (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), topic_id UUID NOT NULL REFERENCES work_topics(id) ON DELETE CASCADE, drive_id VARCHAR(80) NOT NULL, title VARCHAR(300) NOT NULL, kind VARCHAR(12) NOT NULL DEFAULT 'other', size BIGINT, shown BOOLEAN NOT NULL DEFAULT false, is_open BOOLEAN, edited BOOLEAN NOT NULL DEFAULT false, pos INTEGER NOT NULL DEFAULT 0, UNIQUE (topic_id,drive_id))`,
      `CREATE TABLE IF NOT EXISTS tracks (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title VARCHAR(120) NOT NULL, type VARCHAR(20) NOT NULL, size INTEGER NOT NULL, data BYTEA NOT NULL, is_on BOOLEAN NOT NULL DEFAULT true, pos INTEGER NOT NULL DEFAULT 0, created_by UUID REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT NOW())`,
      `ALTER TABLE tracks ALTER COLUMN data SET STORAGE EXTERNAL`, // songs don't shrink, and this reads parts of them fast
      // the opening film and the tutorial, each played once, and again whenever an admin asks
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS film_next BOOLEAN NOT NULL DEFAULT true`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS tour_next BOOLEAN NOT NULL DEFAULT false`, // people already here have had theirs
      `ALTER TABLE users ALTER COLUMN tour_next SET DEFAULT true`,
      `CREATE TABLE IF NOT EXISTS films (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title VARCHAR(120) NOT NULL, type VARCHAR(20) NOT NULL, size INTEGER NOT NULL, data BYTEA NOT NULL, created_by UUID REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT NOW())`,
      `ALTER TABLE films ALTER COLUMN data SET STORAGE EXTERNAL`,
      // where people went in Filmelo, kept for six months
      `CREATE TABLE IF NOT EXISTS user_trail (id BIGSERIAL PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind VARCHAR(8) NOT NULL, path VARCHAR(200), label VARCHAR(120), at TIMESTAMPTZ NOT NULL DEFAULT NOW(), visit VARCHAR(40), secs INTEGER)`,
      `CREATE INDEX IF NOT EXISTS user_trail_who ON user_trail (user_id, at DESC)`,
      `CREATE INDEX IF NOT EXISTS user_trail_at ON user_trail (at DESC)`,
      `DELETE FROM user_trail WHERE at < NOW() - INTERVAL '180 days'`,
      // money handed over to someone, so what they are owed can go back to nothing
      `CREATE TABLE IF NOT EXISTS payouts (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, amount NUMERIC(12,2) NOT NULL CHECK (amount>0), paid_by UUID REFERENCES users(id) ON DELETE SET NULL, paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
      `CREATE INDEX IF NOT EXISTS payouts_user ON payouts (user_id)`,
      // how many videos a month's Trello card promises, even before they are named
      `ALTER TABLE projects ADD COLUMN IF NOT EXISTS orion_planned INT`,
      // finished is one thing, out on Instagram is another
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ`,
      `UPDATE tasks SET posted_at=COALESCE(completed_at,NOW()) WHERE orion_last='POSTED' AND status='done' AND posted_at IS NULL AND NOT EXISTS (SELECT 1 FROM app_settings WHERE key='posted_stage')`,
      `INSERT INTO app_settings (key,value) VALUES ('posted_stage','true'::jsonb) ON CONFLICT DO NOTHING`,
      // a project holds videos and static posts
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NOT NULL DEFAULT 'video'`,
      // the name the team gives a post, shown instead of its caption
      `ALTER TABLE posts ADD COLUMN IF NOT EXISTS alias VARCHAR(120)`,
      // the character someone made for themselves
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar JSONB`,
      // the finished video on Google Drive, and the Instagram post (or just the day) it went out as
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS drive_link VARCHAR(500)`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS drive_open BOOLEAN`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS post_id UUID REFERENCES posts(id) ON DELETE SET NULL`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS posted_on DATE`,
      `CREATE UNIQUE INDEX IF NOT EXISTS tasks_post_once ON tasks(post_id) WHERE post_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS tasks_posted_on ON tasks(posted_on) WHERE posted_on IS NOT NULL`,
      `ALTER TABLE deliverables ADD COLUMN IF NOT EXISTS task_id UUID UNIQUE REFERENCES tasks(id) ON DELETE CASCADE`,
      // what each client login was given to see
      `CREATE TABLE IF NOT EXISTS project_viewers (project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (project_id,user_id))`,
      `CREATE TABLE IF NOT EXISTS task_viewers (task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, told BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (task_id,user_id))`,
      // shooting days, and when each video was filmed and its footage uploaded
      `CREATE TABLE IF NOT EXISTS shoots (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE, title VARCHAR(200) NOT NULL, day DATE NOT NULL, start_time VARCHAR(5), place VARCHAR(200), note TEXT, footage_link VARCHAR(500), people UUID[] NOT NULL DEFAULT '{}', created_by UUID REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`,
      `CREATE INDEX IF NOT EXISTS shoots_day ON shoots(day)`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS shoot_id UUID REFERENCES shoots(id) ON DELETE SET NULL`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS shoot_pos INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS shot_at TIMESTAMPTZ`,
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ`,
      `CREATE INDEX IF NOT EXISTS tasks_shoot ON tasks(shoot_id) WHERE shoot_id IS NOT NULL`,
      // a finished design made from its Instagram post, by saying "we made this"
      `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS from_post BOOLEAN NOT NULL DEFAULT false`,
      // what each brand's ads cost, month by month; kept here for good
      `CREATE TABLE IF NOT EXISTS ad_months (brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE, month CHAR(7) NOT NULL, spent NUMERIC(12,2) NOT NULL DEFAULT 0, budget NUMERIC(12,2), updated_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (brand_id,month))`,
      // people called over in a task's comments
      `ALTER TABLE task_comments ADD COLUMN IF NOT EXISTS mentions UUID[] NOT NULL DEFAULT '{}'`,
      // once: whatever a client could already see stays visible to them
      `INSERT INTO project_viewers (project_id,user_id) SELECT p.id,c.user_id FROM projects p JOIN clients c ON c.id=p.client_id WHERE c.user_id IS NOT NULL AND p.orion_card IS NULL AND NOT EXISTS (SELECT 1 FROM app_settings WHERE key='portal_choice') ON CONFLICT DO NOTHING`,
      `INSERT INTO app_settings (key,value) VALUES ('portal_choice','true'::jsonb) ON CONFLICT DO NOTHING`,
      // a post belongs to the team's own day, the same day the calendar shows it on
      `UPDATE posts SET posted_on=(posted_at AT TIME ZONE 'Asia/Karachi')::date WHERE posted_on<>(posted_at AT TIME ZONE 'Asia/Karachi')::date`,
    ];
    for (const sql of alters) {
      try { await client.query(sql); }
      catch (err) { console.error('Schema update:', err.message); throw err; } // never run half-updated
    }

    await client.query(require('../lib/brandsql'));
    await require('../lib/super').ensureSuper(client);
    await require('../lib/cards').fill(client);
    console.log('✅ All tables ready');
  } catch (err) {
    console.error('❌ DB init failed:', err.message); throw err;
  } finally { client.release(); }
};

module.exports = { pool, initDB };
