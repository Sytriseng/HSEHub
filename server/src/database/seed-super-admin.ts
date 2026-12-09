import { pool } from './pool.js'
import { databaseErrorCode } from './connection.js'
import { hashPassword } from '../auth/crypto.js'

async function seedSuperAdmin(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.SUPER_ADMIN_PASSWORD

  if (!email || !password) {
    throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD for this controlled setup command.')
  }
  if (email !== 'danialosh98@gmail.com') {
    throw new Error('This setup command is restricted to the configured initial Super Admin email.')
  }
  if (password.length < 12) throw new Error('SUPER_ADMIN_PASSWORD must contain at least 12 characters.')

  const role = await pool.query("SELECT id FROM hse_roles WHERE name='System Administrator'")
  if (!role.rows[0]) throw new Error('Run migrations before seeding the Super Admin.')

  const passwordHash = await hashPassword(password)
  await pool.query(`INSERT INTO hse_users(email,display_name,password_hash,status,email_verified,role_id)
    VALUES($1,'Initial Super Admin',$2,'APPROVED',true,$3)
    ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,status='APPROVED',email_verified=true,role_id=EXCLUDED.role_id,updated_at=now()`,
    [email, passwordHash, role.rows[0].id])

  console.log(JSON.stringify({ level: 'info', message: 'Controlled Super Admin setup completed', email }))
}

seedSuperAdmin().finally(() => pool.end()).catch((error) => {
  console.error(JSON.stringify({ level: 'error', message: 'Super Admin setup failed', code: databaseErrorCode(error) }))
  process.exitCode = 1
})
