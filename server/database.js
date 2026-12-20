import { Pool } from 'pg'
import supabaseCA from './supabase-ca.js'

export function databaseOptions(connectionString) {
  const url = new URL(connectionString)
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw Error('Use a PostgreSQL URL')
  // pg connection-string options can override the TLS configuration.
  url.search = ''
  const ssl = {rejectUnauthorized: true}
  if (url.hostname.endsWith('.pooler.supabase.com') || /^db\.[a-z0-9]+\.supabase\.co$/.test(url.hostname)) {
    ssl.ca = supabaseCA
  }
  return {connectionString:url.href,ssl,max:3,idleTimeoutMillis:5000,
    connectionTimeoutMillis:5000,query_timeout:5000,allowExitOnIdle:true}
}

export function openDatabase(connectionString) {
  const pool = new Pool(databaseOptions(connectionString))
  pool.on('error',()=>console.error('Checkout database connection interrupted'))
  return pool
}
